import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TipoNotificacion } from '../../../compartido/tipos/tipo-notificacion.enum';
import { crearDoble } from '../../../pruebas/dobles';
import { crearCurso, crearUsuario } from '../../../pruebas/fabricas';
import { CorreoService } from '../../correo/aplicacion/correo.service';
import { CursoRepositorio } from '../../cursos/dominio/curso.repositorio';
import { Matricula } from '../../matriculas/dominio/matricula.entity';
import { MatriculaRepositorio } from '../../matriculas/dominio/matricula.repositorio';
import { NotificacionesService } from '../../notificaciones/aplicacion/notificaciones.service';
import { UsuarioRepositorio } from '../../usuarios/dominio/usuario.repositorio';
import { Material } from '../dominio/material.entity';
import { MaterialRepositorio } from '../dominio/material.repositorio';
import { MaterialesService } from './materiales.service';

const INSTITUCION = 'institucion-1';
const matricula = (estudianteId: string) =>
  new Matricula(`matricula-${estudianteId}`, INSTITUCION, 'curso-1', estudianteId, new Date());
const solicitante = (id: string, rol: 'profesor' | 'estudiante' | 'coordinador') => ({
  id,
  esProfesor: rol === 'profesor',
  esEstudiante: rol === 'estudiante',
});

describe('MaterialesService', () => {
  let materiales: jest.Mocked<MaterialRepositorio>;
  let cursos: jest.Mocked<CursoRepositorio>;
  let matriculas: jest.Mocked<MatriculaRepositorio>;
  let usuarios: jest.Mocked<UsuarioRepositorio>;
  let correo: jest.Mocked<CorreoService>;
  let notificaciones: jest.Mocked<NotificacionesService>;
  let servicio: MaterialesService;

  const publicar = (profesorId = 'profesor-1') =>
    servicio.publicar(INSTITUCION, profesorId, 'curso-1', 'Guía 1', 'https://ejemplo.test/guia.pdf');

  beforeEach(() => {
    materiales = crearDoble<MaterialRepositorio>('crear', 'listarPorCurso', 'eliminar');
    cursos = crearDoble<CursoRepositorio>('buscarPorIdEnInstitucion');
    matriculas = crearDoble<MatriculaRepositorio>('existe', 'listarPorCurso');
    usuarios = crearDoble<UsuarioRepositorio>('buscarPorId');
    correo = crearDoble<CorreoService>('enviarAvisoMaterialNuevo');
    notificaciones = crearDoble<NotificacionesService>('crear');
    servicio = new MaterialesService(materiales, cursos, matriculas, usuarios, correo, notificaciones);

    cursos.buscarPorIdEnInstitucion.mockResolvedValue(crearCurso());
    matriculas.listarPorCurso.mockResolvedValue([]);
    materiales.crear.mockImplementation(async (datos) =>
      Object.assign(new Material('material-1', '', '', '', '', '', datos.fecha), datos),
    );
  });

  describe('publicar', () => {
    it.each([
      ['el curso no existe en la institución', null],
      ['el curso lo dicta otro profesor', crearCurso({ profesorId: 'profesor-2' })],
    ])('rechaza la publicación si %s', async (_caso, curso) => {
      cursos.buscarPorIdEnInstitucion.mockResolvedValue(curso);

      await expect(publicar()).rejects.toThrow(ForbiddenException);
      expect(materiales.crear).not.toHaveBeenCalled();
    });

    it('guarda el material a nombre del profesor, en su institución', async () => {
      await publicar();

      expect(materiales.crear).toHaveBeenCalledWith(
        expect.objectContaining({
          institucionId: INSTITUCION,
          cursoId: 'curso-1',
          titulo: 'Guía 1',
          archivoUrl: 'https://ejemplo.test/guia.pdf',
          publicadoPor: 'profesor-1',
        }),
      );
    });

    it('avisa a cada estudiante matriculado por correo y notificación', async () => {
      matriculas.listarPorCurso.mockResolvedValue([matricula('estudiante-1'), matricula('estudiante-2')]);
      usuarios.buscarPorId.mockImplementation(async (id) =>
        crearUsuario({ id, nombre: id, email: `${id}@prueba.test` }),
      );

      await publicar();

      expect(matriculas.listarPorCurso).toHaveBeenCalledWith(INSTITUCION, 'curso-1');
      expect(correo.enviarAvisoMaterialNuevo).toHaveBeenCalledTimes(2);
      expect(correo.enviarAvisoMaterialNuevo).toHaveBeenCalledWith(
        'estudiante-2@prueba.test',
        'estudiante-2',
        'Matemáticas',
        'Guía 1',
      );
      expect(notificaciones.crear).toHaveBeenCalledWith({
        institucionId: INSTITUCION,
        usuarioId: 'estudiante-1',
        tipo: TipoNotificacion.MATERIAL_NUEVO,
        titulo: 'Nuevo material en Matemáticas',
        mensaje: 'Guía 1',
        enlace: '/estudiante/cursos/curso-1/material',
      });
    });

    it('no avisa a nadie si el curso no tiene estudiantes', async () => {
      await publicar();

      expect(correo.enviarAvisoMaterialNuevo).not.toHaveBeenCalled();
      expect(notificaciones.crear).not.toHaveBeenCalled();
    });

    it('omite a los estudiantes que ya no existen y avisa al resto', async () => {
      matriculas.listarPorCurso.mockResolvedValue([matricula('estudiante-1'), matricula('estudiante-2')]);
      usuarios.buscarPorId.mockImplementation(async (id) => (id === 'estudiante-1' ? null : crearUsuario({ id })));

      await publicar();

      expect(notificaciones.crear).toHaveBeenCalledTimes(1);
      expect(notificaciones.crear).toHaveBeenCalledWith(expect.objectContaining({ usuarioId: 'estudiante-2' }));
    });
  });

  describe('listarPorCurso', () => {
    it('responde que no existe cuando el curso no es de la institución', async () => {
      cursos.buscarPorIdEnInstitucion.mockResolvedValue(null);

      await expect(
        servicio.listarPorCurso(INSTITUCION, 'curso-1', solicitante('coordinador-1', 'coordinador')),
      ).rejects.toThrow(NotFoundException);
    });

    it('el coordinador consulta el material de cualquier curso', async () => {
      await servicio.listarPorCurso(INSTITUCION, 'curso-1', solicitante('coordinador-1', 'coordinador'));

      expect(materiales.listarPorCurso).toHaveBeenCalledWith(INSTITUCION, 'curso-1');
    });

    it('el profesor consulta sólo el material de los cursos que dicta', async () => {
      await servicio.listarPorCurso(INSTITUCION, 'curso-1', solicitante('profesor-1', 'profesor'));
      await expect(
        servicio.listarPorCurso(INSTITUCION, 'curso-1', solicitante('profesor-2', 'profesor')),
      ).rejects.toThrow(ForbiddenException);

      expect(materiales.listarPorCurso).toHaveBeenCalledTimes(1);
    });

    it('el estudiante consulta el material sólo si está matriculado', async () => {
      matriculas.existe.mockImplementation(
        async (_institucion, _curso, estudianteId) => estudianteId === 'estudiante-1',
      );

      await servicio.listarPorCurso(INSTITUCION, 'curso-1', solicitante('estudiante-1', 'estudiante'));
      await expect(
        servicio.listarPorCurso(INSTITUCION, 'curso-1', solicitante('estudiante-2', 'estudiante')),
      ).rejects.toThrow(new ForbiddenException('No estás matriculado en este curso'));

      expect(materiales.listarPorCurso).toHaveBeenCalledTimes(1);
    });
  });

  describe('eliminar', () => {
    it('elimina el material indicando el curso, para que no se borre el de otro curso', async () => {
      await servicio.eliminar(INSTITUCION, 'profesor-1', 'curso-1', 'material-1');

      expect(materiales.eliminar).toHaveBeenCalledWith('material-1', INSTITUCION, 'curso-1');
    });

    it('no deja que otro profesor borre material de un curso ajeno', async () => {
      await expect(servicio.eliminar(INSTITUCION, 'profesor-2', 'curso-1', 'material-1')).rejects.toThrow(
        ForbiddenException,
      );
      expect(materiales.eliminar).not.toHaveBeenCalled();
    });
  });
});
