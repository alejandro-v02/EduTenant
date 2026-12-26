import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TipoNotificacion } from '../../../compartido/tipos/tipo-notificacion.enum';
import { UMBRAL_NOTA_BAJA } from '../../../compartido/tipos/umbrales';
import { crearDoble } from '../../../pruebas/dobles';
import { crearCurso, crearUsuario } from '../../../pruebas/fabricas';
import { CorreoService } from '../../correo/aplicacion/correo.service';
import { CursoRepositorio } from '../../cursos/dominio/curso.repositorio';
import { MatriculaRepositorio } from '../../matriculas/dominio/matricula.repositorio';
import { NotificacionesService } from '../../notificaciones/aplicacion/notificaciones.service';
import { UsuarioRepositorio } from '../../usuarios/dominio/usuario.repositorio';
import { Nota } from '../dominio/nota.entity';
import { NotaRepositorio } from '../dominio/nota.repositorio';
import { NotasService } from './notas.service';

const INSTITUCION = 'institucion-1';
const FECHA = new Date('2026-11-30');
const notaGuardada = (cambios: Partial<Nota> = {}) =>
  Object.assign(new Nota('nota-1', INSTITUCION, 'curso-1', 'estudiante-1', 4, 'Taller 1', FECHA), cambios);

describe('NotasService', () => {
  let notas: jest.Mocked<NotaRepositorio>;
  let cursos: jest.Mocked<CursoRepositorio>;
  let matriculas: jest.Mocked<MatriculaRepositorio>;
  let usuarios: jest.Mocked<UsuarioRepositorio>;
  let correo: jest.Mocked<CorreoService>;
  let notificaciones: jest.Mocked<NotificacionesService>;
  let servicio: NotasService;

  const crear = (valor: number, profesorId = 'profesor-1') =>
    servicio.crear(INSTITUCION, profesorId, 'curso-1', 'estudiante-1', valor, 'Taller 1', FECHA);

  beforeEach(() => {
    notas = crearDoble<NotaRepositorio>(
      'crear',
      'buscarPorIdEnInstitucion',
      'actualizar',
      'eliminar',
      'listarPorCurso',
      'listarPorEstudiante',
    );
    cursos = crearDoble<CursoRepositorio>('buscarPorIdEnInstitucion');
    matriculas = crearDoble<MatriculaRepositorio>('existe');
    usuarios = crearDoble<UsuarioRepositorio>('buscarPorId');
    correo = crearDoble<CorreoService>('enviarAvisoNotaBaja');
    notificaciones = crearDoble<NotificacionesService>('crear');
    servicio = new NotasService(notas, cursos, matriculas, usuarios, correo, notificaciones);

    cursos.buscarPorIdEnInstitucion.mockResolvedValue(crearCurso());
    matriculas.existe.mockResolvedValue(true);
    usuarios.buscarPorId.mockResolvedValue(crearUsuario({ id: 'estudiante-1', email: 'ana@prueba.test' }));
    notas.crear.mockImplementation(async (datos) =>
      notaGuardada({ valor: datos.valor, descripcion: datos.descripcion }),
    );
  });

  describe('crear', () => {
    it.each([
      ['el curso no existe en la institución', null],
      ['el curso lo dicta otro profesor', crearCurso({ profesorId: 'profesor-2' })],
    ])('rechaza la nota si %s', async (_caso, curso) => {
      cursos.buscarPorIdEnInstitucion.mockResolvedValue(curso);

      await expect(crear(UMBRAL_NOTA_BAJA + 1)).rejects.toThrow(ForbiddenException);
      expect(notas.crear).not.toHaveBeenCalled();
    });

    it('rechaza la nota de un estudiante que no está matriculado', async () => {
      matriculas.existe.mockResolvedValue(false);

      await expect(crear(UMBRAL_NOTA_BAJA + 1)).rejects.toThrow(ForbiddenException);
      expect(matriculas.existe).toHaveBeenCalledWith(INSTITUCION, 'curso-1', 'estudiante-1');
      expect(notas.crear).not.toHaveBeenCalled();
    });

    it('guarda la nota en la institución del profesor', async () => {
      await crear(UMBRAL_NOTA_BAJA + 1);

      expect(notas.crear).toHaveBeenCalledWith({
        institucionId: INSTITUCION,
        cursoId: 'curso-1',
        estudianteId: 'estudiante-1',
        valor: UMBRAL_NOTA_BAJA + 1,
        descripcion: 'Taller 1',
        fecha: FECHA,
      });
    });

    it('avisa por correo y notificación cuando la nota queda por debajo del umbral', async () => {
      const valor = UMBRAL_NOTA_BAJA - 0.5;

      await crear(valor);

      expect(correo.enviarAvisoNotaBaja).toHaveBeenCalledWith(
        'ana@prueba.test',
        'Ana',
        'Matemáticas',
        valor,
        'Taller 1',
      );
      expect(notificaciones.crear).toHaveBeenCalledWith({
        institucionId: INSTITUCION,
        usuarioId: 'estudiante-1',
        tipo: TipoNotificacion.NOTA_BAJA,
        titulo: 'Nota baja en Matemáticas',
        mensaje: `Te registraron ${valor} en "Taller 1".`,
        enlace: '/estudiante/notas',
      });
    });

    it.each([UMBRAL_NOTA_BAJA, UMBRAL_NOTA_BAJA + 1])('no avisa cuando la nota es %s', async (valor) => {
      await crear(valor);

      expect(correo.enviarAvisoNotaBaja).not.toHaveBeenCalled();
      expect(notificaciones.crear).not.toHaveBeenCalled();
    });

    it('guarda la nota aunque el estudiante ya no exista para avisarle', async () => {
      usuarios.buscarPorId.mockResolvedValue(null);

      await expect(crear(UMBRAL_NOTA_BAJA - 1)).resolves.toMatchObject({ id: 'nota-1' });
      expect(notificaciones.crear).not.toHaveBeenCalled();
    });
  });

  describe('actualizar', () => {
    beforeEach(() => notas.buscarPorIdEnInstitucion.mockResolvedValue(notaGuardada()));

    it('responde que no existe cuando la nota no es de la institución', async () => {
      notas.buscarPorIdEnInstitucion.mockResolvedValue(null);

      await expect(servicio.actualizar(INSTITUCION, 'profesor-1', 'nota-1', { valor: 4 })).rejects.toThrow(
        NotFoundException,
      );
      expect(notas.buscarPorIdEnInstitucion).toHaveBeenCalledWith('nota-1', INSTITUCION);
    });

    it('no deja que otro profesor modifique la nota', async () => {
      await expect(servicio.actualizar(INSTITUCION, 'profesor-2', 'nota-1', { valor: 4 })).rejects.toThrow(
        ForbiddenException,
      );
      expect(notas.actualizar).not.toHaveBeenCalled();
    });

    it('el profesor del curso aplica sólo los cambios enviados', async () => {
      await servicio.actualizar(INSTITUCION, 'profesor-1', 'nota-1', { descripcion: 'Taller 1 (revisado)' });

      expect(notas.actualizar).toHaveBeenCalledWith('nota-1', INSTITUCION, { descripcion: 'Taller 1 (revisado)' });
    });
  });

  describe('eliminar', () => {
    it('borra la nota del profesor del curso', async () => {
      notas.buscarPorIdEnInstitucion.mockResolvedValue(notaGuardada());

      await servicio.eliminar(INSTITUCION, 'profesor-1', 'nota-1');

      expect(notas.eliminar).toHaveBeenCalledWith('nota-1', INSTITUCION);
    });

    it('responde que no existe cuando la nota no es de la institución', async () => {
      notas.buscarPorIdEnInstitucion.mockResolvedValue(null);

      await expect(servicio.eliminar(INSTITUCION, 'profesor-1', 'nota-1')).rejects.toThrow(NotFoundException);
      expect(notas.eliminar).not.toHaveBeenCalled();
    });

    it('no deja que otro profesor la borre', async () => {
      notas.buscarPorIdEnInstitucion.mockResolvedValue(notaGuardada());

      await expect(servicio.eliminar(INSTITUCION, 'profesor-2', 'nota-1')).rejects.toThrow(ForbiddenException);
      expect(notas.eliminar).not.toHaveBeenCalled();
    });
  });

  describe('listarPorCurso', () => {
    it('responde que no existe cuando el curso no es de la institución', async () => {
      cursos.buscarPorIdEnInstitucion.mockResolvedValue(null);

      await expect(servicio.listarPorCurso(INSTITUCION, 'curso-1')).rejects.toThrow(NotFoundException);
    });

    it('el coordinador (sin profesorId) consulta cualquier curso', async () => {
      await servicio.listarPorCurso(INSTITUCION, 'curso-1');

      expect(notas.listarPorCurso).toHaveBeenCalledWith(INSTITUCION, 'curso-1');
    });

    it('el profesor consulta sólo los cursos que dicta', async () => {
      await servicio.listarPorCurso(INSTITUCION, 'curso-1', 'profesor-1');
      await expect(servicio.listarPorCurso(INSTITUCION, 'curso-1', 'profesor-2')).rejects.toThrow(ForbiddenException);

      expect(notas.listarPorCurso).toHaveBeenCalledTimes(1);
    });
  });

  it('el estudiante consulta sus propias notas dentro de su institución', async () => {
    await servicio.listarPropias(INSTITUCION, 'estudiante-1');

    expect(notas.listarPorEstudiante).toHaveBeenCalledWith(INSTITUCION, 'estudiante-1');
  });
});
