import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { EstadoAsistencia } from '../../../compartido/tipos/estado-asistencia.enum';
import { TipoNotificacion } from '../../../compartido/tipos/tipo-notificacion.enum';
import { crearDoble } from '../../../pruebas/dobles';
import { crearCurso, crearUsuario } from '../../../pruebas/fabricas';
import { CorreoService } from '../../correo/aplicacion/correo.service';
import { CursoRepositorio } from '../../cursos/dominio/curso.repositorio';
import { MatriculaRepositorio } from '../../matriculas/dominio/matricula.repositorio';
import { NotificacionesService } from '../../notificaciones/aplicacion/notificaciones.service';
import { UsuarioRepositorio } from '../../usuarios/dominio/usuario.repositorio';
import { Asistencia } from '../dominio/asistencia.entity';
import { AsistenciaRepositorio } from '../dominio/asistencia.repositorio';
import { AsistenciaService } from './asistencia.service';

const INSTITUCION = 'institucion-1';
// Las fechas llegan como 'YYYY-MM-DD', es decir, medianoche UTC.
const FECHA = new Date('2026-11-30');
const registroPrevio = (estado: EstadoAsistencia) =>
  new Asistencia('asistencia-1', INSTITUCION, 'curso-1', 'estudiante-1', FECHA, estado);

describe('AsistenciaService', () => {
  let asistencias: jest.Mocked<AsistenciaRepositorio>;
  let cursos: jest.Mocked<CursoRepositorio>;
  let matriculas: jest.Mocked<MatriculaRepositorio>;
  let usuarios: jest.Mocked<UsuarioRepositorio>;
  let correo: jest.Mocked<CorreoService>;
  let notificaciones: jest.Mocked<NotificacionesService>;
  let servicio: AsistenciaService;

  const registrar = (estado: EstadoAsistencia, profesorId = 'profesor-1') =>
    servicio.registrar(INSTITUCION, profesorId, 'curso-1', 'estudiante-1', FECHA, estado);

  beforeEach(() => {
    asistencias = crearDoble<AsistenciaRepositorio>(
      'registrar',
      'buscarPorCursoFechaEstudiante',
      'actualizarEstado',
      'listarPorCurso',
      'listarPorEstudiante',
    );
    cursos = crearDoble<CursoRepositorio>('buscarPorIdEnInstitucion');
    matriculas = crearDoble<MatriculaRepositorio>('existe');
    usuarios = crearDoble<UsuarioRepositorio>('buscarPorId');
    correo = crearDoble<CorreoService>('enviarAvisoInasistencia');
    notificaciones = crearDoble<NotificacionesService>('crear');
    servicio = new AsistenciaService(asistencias, cursos, matriculas, usuarios, correo, notificaciones);

    cursos.buscarPorIdEnInstitucion.mockResolvedValue(crearCurso());
    matriculas.existe.mockResolvedValue(true);
    usuarios.buscarPorId.mockResolvedValue(crearUsuario({ id: 'estudiante-1', email: 'ana@prueba.test' }));
    asistencias.buscarPorCursoFechaEstudiante.mockResolvedValue(null);
  });

  describe('registrar', () => {
    it.each([
      ['el curso no existe en la institución', null],
      ['el curso lo dicta otro profesor', crearCurso({ profesorId: 'profesor-2' })],
    ])('rechaza el registro si %s', async (_caso, curso) => {
      cursos.buscarPorIdEnInstitucion.mockResolvedValue(curso);

      await expect(registrar(EstadoAsistencia.PRESENTE)).rejects.toThrow(ForbiddenException);
      expect(asistencias.registrar).not.toHaveBeenCalled();
    });

    it('rechaza el registro de un estudiante que no está matriculado', async () => {
      matriculas.existe.mockResolvedValue(false);

      await expect(registrar(EstadoAsistencia.PRESENTE)).rejects.toThrow(ForbiddenException);
      expect(matriculas.existe).toHaveBeenCalledWith(INSTITUCION, 'curso-1', 'estudiante-1');
      expect(asistencias.registrar).not.toHaveBeenCalled();
    });

    it('crea el registro cuando no existía uno para esa fecha', async () => {
      await registrar(EstadoAsistencia.PRESENTE);

      expect(asistencias.registrar).toHaveBeenCalledWith({
        institucionId: INSTITUCION,
        cursoId: 'curso-1',
        estudianteId: 'estudiante-1',
        fecha: FECHA,
        estado: EstadoAsistencia.PRESENTE,
      });
      expect(asistencias.actualizarEstado).not.toHaveBeenCalled();
    });

    it('actualiza el registro existente en lugar de duplicarlo', async () => {
      asistencias.buscarPorCursoFechaEstudiante.mockResolvedValue(registroPrevio(EstadoAsistencia.PRESENTE));

      await registrar(EstadoAsistencia.TARDE);

      expect(asistencias.actualizarEstado).toHaveBeenCalledWith('asistencia-1', INSTITUCION, EstadoAsistencia.TARDE);
      expect(asistencias.registrar).not.toHaveBeenCalled();
    });

    it.each([EstadoAsistencia.PRESENTE, EstadoAsistencia.TARDE])(
      'no avisa a nadie cuando el estado es %s',
      async (estado) => {
        await registrar(estado);

        expect(correo.enviarAvisoInasistencia).not.toHaveBeenCalled();
        expect(notificaciones.crear).not.toHaveBeenCalled();
      },
    );

    it('avisa por correo y notificación cuando el estudiante queda ausente', async () => {
      await registrar(EstadoAsistencia.AUSENTE);

      expect(correo.enviarAvisoInasistencia).toHaveBeenCalledWith(
        'ana@prueba.test',
        'Ana',
        'Matemáticas',
        '30/11/2026',
      );
      expect(notificaciones.crear).toHaveBeenCalledWith({
        institucionId: INSTITUCION,
        usuarioId: 'estudiante-1',
        tipo: TipoNotificacion.INASISTENCIA,
        titulo: 'Inasistencia en Matemáticas',
        mensaje: 'Se registró tu inasistencia del 30/11/2026.',
        enlace: '/estudiante/asistencia',
      });
    });

    it('avisa cuando un estudiante que estaba presente pasa a ausente', async () => {
      asistencias.buscarPorCursoFechaEstudiante.mockResolvedValue(registroPrevio(EstadoAsistencia.PRESENTE));

      await registrar(EstadoAsistencia.AUSENTE);

      expect(notificaciones.crear).toHaveBeenCalledTimes(1);
    });

    it('no repite el aviso cuando se vuelve a guardar la misma ausencia', async () => {
      asistencias.buscarPorCursoFechaEstudiante.mockResolvedValue(registroPrevio(EstadoAsistencia.AUSENTE));

      await registrar(EstadoAsistencia.AUSENTE);

      expect(correo.enviarAvisoInasistencia).not.toHaveBeenCalled();
      expect(notificaciones.crear).not.toHaveBeenCalled();
    });

    it('muestra el día correcto aunque el servidor esté al oeste de UTC', async () => {
      const zonaOriginal = process.env.TZ;
      process.env.TZ = 'America/Bogota';
      try {
        await registrar(EstadoAsistencia.AUSENTE);
      } finally {
        if (zonaOriginal === undefined) delete process.env.TZ;
        else process.env.TZ = zonaOriginal;
      }

      expect(correo.enviarAvisoInasistencia).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.anything(),
        '30/11/2026',
      );
    });

    it('no falla si el curso o el estudiante desaparecieron antes de avisar', async () => {
      usuarios.buscarPorId.mockResolvedValue(null);

      await expect(registrar(EstadoAsistencia.AUSENTE)).resolves.toBeUndefined();
      expect(notificaciones.crear).not.toHaveBeenCalled();
    });
  });

  describe('listarPorCurso', () => {
    it('responde que no existe cuando el curso no es de la institución', async () => {
      cursos.buscarPorIdEnInstitucion.mockResolvedValue(null);

      await expect(servicio.listarPorCurso(INSTITUCION, 'curso-1')).rejects.toThrow(NotFoundException);
    });

    it('el coordinador (sin profesorId) consulta cualquier curso', async () => {
      await servicio.listarPorCurso(INSTITUCION, 'curso-1');

      expect(asistencias.listarPorCurso).toHaveBeenCalledWith(INSTITUCION, 'curso-1');
    });

    it('el profesor consulta sólo los cursos que dicta', async () => {
      await servicio.listarPorCurso(INSTITUCION, 'curso-1', 'profesor-1');
      await expect(servicio.listarPorCurso(INSTITUCION, 'curso-1', 'profesor-2')).rejects.toThrow(ForbiddenException);

      expect(asistencias.listarPorCurso).toHaveBeenCalledTimes(1);
    });
  });

  it('el estudiante consulta su propia asistencia dentro de su institución', async () => {
    await servicio.listarPropia(INSTITUCION, 'estudiante-1');

    expect(asistencias.listarPorEstudiante).toHaveBeenCalledWith(INSTITUCION, 'estudiante-1');
  });
});
