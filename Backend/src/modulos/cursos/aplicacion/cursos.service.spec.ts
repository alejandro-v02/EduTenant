import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { RolUsuario } from '../../../compartido/tipos/rol.enum';
import { UsuarioAutenticado } from '../../../compartido/tipos/usuario-autenticado.interface';
import { crearDoble } from '../../../pruebas/dobles';
import { crearCurso, crearUsuario } from '../../../pruebas/fabricas';
import { UsuarioRepositorio } from '../../usuarios/dominio/usuario.repositorio';
import { CursoRepositorio } from '../dominio/curso.repositorio';
import { CursosService } from './cursos.service';

const INSTITUCION = 'institucion-1';
const solicitante = (rol: RolUsuario, id = 'usuario-1'): UsuarioAutenticado => ({
  id,
  institucionId: INSTITUCION,
  rol,
});

describe('CursosService', () => {
  let cursos: jest.Mocked<CursoRepositorio>;
  let usuarios: jest.Mocked<UsuarioRepositorio>;
  let servicio: CursosService;

  beforeEach(() => {
    cursos = crearDoble<CursoRepositorio>(
      'crear',
      'buscarPorIdEnInstitucion',
      'listarPorInstitucion',
      'listarPorProfesor',
      'listarPorEstudiante',
      'actualizar',
      'eliminar',
    );
    usuarios = crearDoble<UsuarioRepositorio>('buscarPorIdEnInstitucion');
    servicio = new CursosService(cursos, usuarios);
  });

  describe('listar', () => {
    it('el coordinador ve todos los cursos de la institución', async () => {
      cursos.listarPorInstitucion.mockResolvedValue([crearCurso()]);

      await servicio.listar(INSTITUCION, solicitante(RolUsuario.COORDINADOR));

      expect(cursos.listarPorInstitucion).toHaveBeenCalledWith(INSTITUCION);
    });

    it('el profesor ve sólo los que dicta', async () => {
      await servicio.listar(INSTITUCION, solicitante(RolUsuario.PROFESOR, 'profesor-7'));

      expect(cursos.listarPorProfesor).toHaveBeenCalledWith(INSTITUCION, 'profesor-7');
      expect(cursos.listarPorInstitucion).not.toHaveBeenCalled();
    });

    it('el estudiante ve sólo aquellos en los que está matriculado', async () => {
      await servicio.listar(INSTITUCION, solicitante(RolUsuario.ESTUDIANTE, 'estudiante-7'));

      expect(cursos.listarPorEstudiante).toHaveBeenCalledWith(INSTITUCION, 'estudiante-7');
      expect(cursos.listarPorInstitucion).not.toHaveBeenCalled();
    });
  });

  describe('obtener', () => {
    it('responde que no existe cuando el curso no es de la institución', async () => {
      cursos.buscarPorIdEnInstitucion.mockResolvedValue(null);

      await expect(servicio.obtener(INSTITUCION, 'curso-1', solicitante(RolUsuario.COORDINADOR))).rejects.toThrow(
        NotFoundException,
      );
      expect(cursos.buscarPorIdEnInstitucion).toHaveBeenCalledWith('curso-1', INSTITUCION);
    });

    it('el coordinador abre cualquier curso de su institución', async () => {
      cursos.buscarPorIdEnInstitucion.mockResolvedValue(crearCurso());

      await expect(
        servicio.obtener(INSTITUCION, 'curso-1', solicitante(RolUsuario.COORDINADOR)),
      ).resolves.toMatchObject({
        id: 'curso-1',
      });
    });

    it('el profesor abre sólo los cursos que dicta', async () => {
      cursos.buscarPorIdEnInstitucion.mockResolvedValue(crearCurso());
      cursos.listarPorProfesor.mockImplementation(async (_institucion, profesorId) =>
        profesorId === 'profesor-1' ? [crearCurso()] : [],
      );

      await expect(
        servicio.obtener(INSTITUCION, 'curso-1', solicitante(RolUsuario.PROFESOR, 'profesor-1')),
      ).resolves.toBeDefined();
      await expect(
        servicio.obtener(INSTITUCION, 'curso-1', solicitante(RolUsuario.PROFESOR, 'profesor-2')),
      ).rejects.toThrow(ForbiddenException);
    });

    it('el estudiante abre sólo los cursos en los que está matriculado', async () => {
      cursos.buscarPorIdEnInstitucion.mockResolvedValue(crearCurso());
      cursos.listarPorEstudiante.mockImplementation(async (_institucion, estudianteId) =>
        estudianteId === 'estudiante-1' ? [crearCurso()] : [],
      );

      await expect(
        servicio.obtener(INSTITUCION, 'curso-1', solicitante(RolUsuario.ESTUDIANTE, 'estudiante-1')),
      ).resolves.toBeDefined();
      await expect(
        servicio.obtener(INSTITUCION, 'curso-1', solicitante(RolUsuario.ESTUDIANTE, 'estudiante-2')),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('crear', () => {
    it('crea el curso en la institución indicada, sin profesor ni descripción por defecto', async () => {
      await servicio.crear(INSTITUCION, { nombre: 'Historia' });

      expect(cursos.crear).toHaveBeenCalledWith({
        institucionId: INSTITUCION,
        nombre: 'Historia',
        descripcion: null,
        profesorId: null,
      });
    });

    it('acepta como docente a un profesor de la misma institución', async () => {
      usuarios.buscarPorIdEnInstitucion.mockResolvedValue(crearUsuario({ rol: RolUsuario.PROFESOR }));

      await servicio.crear(INSTITUCION, { nombre: 'Historia', profesorId: 'profesor-1' });

      expect(usuarios.buscarPorIdEnInstitucion).toHaveBeenCalledWith('profesor-1', INSTITUCION);
      expect(cursos.crear).toHaveBeenCalledWith(expect.objectContaining({ profesorId: 'profesor-1' }));
    });

    it.each([
      ['no existe en la institución', null],
      ['no es profesor', crearUsuario({ rol: RolUsuario.ESTUDIANTE })],
    ])('rechaza al docente si %s', async (_caso, usuario) => {
      usuarios.buscarPorIdEnInstitucion.mockResolvedValue(usuario);

      await expect(servicio.crear(INSTITUCION, { nombre: 'Historia', profesorId: 'otro' })).rejects.toThrow(
        ForbiddenException,
      );
      expect(cursos.crear).not.toHaveBeenCalled();
    });

    it('guarda como vacía una descripción en blanco', async () => {
      await servicio.crear(INSTITUCION, { nombre: 'Historia', descripcion: '   ' });

      expect(cursos.crear).toHaveBeenCalledWith(expect.objectContaining({ descripcion: null }));
    });
  });

  describe('actualizar', () => {
    it('conserva el profesor y la descripción cuando no se envían', async () => {
      await servicio.actualizar(INSTITUCION, 'curso-1', { nombre: 'Nuevo nombre' });

      expect(cursos.actualizar).toHaveBeenCalledWith('curso-1', INSTITUCION, { nombre: 'Nuevo nombre' });
    });

    it('quita el profesor asignado cuando se envía null, sin validar a nadie', async () => {
      await servicio.actualizar(INSTITUCION, 'curso-1', { profesorId: null });

      expect(usuarios.buscarPorIdEnInstitucion).not.toHaveBeenCalled();
      expect(cursos.actualizar).toHaveBeenCalledWith('curso-1', INSTITUCION, { profesorId: null });
    });

    it('convierte en vacía una descripción en blanco', async () => {
      await servicio.actualizar(INSTITUCION, 'curso-1', { descripcion: '  ' });

      expect(cursos.actualizar).toHaveBeenCalledWith('curso-1', INSTITUCION, { descripcion: null });
    });

    it('rechaza reasignar el curso a un profesor de otra institución', async () => {
      usuarios.buscarPorIdEnInstitucion.mockResolvedValue(null);

      await expect(servicio.actualizar(INSTITUCION, 'curso-1', { profesorId: 'externo' })).rejects.toThrow(
        ForbiddenException,
      );
      expect(cursos.actualizar).not.toHaveBeenCalled();
    });
  });

  it('elimina el curso acotado a la institución', async () => {
    await servicio.eliminar(INSTITUCION, 'curso-1');

    expect(cursos.eliminar).toHaveBeenCalledWith('curso-1', INSTITUCION);
  });
});
