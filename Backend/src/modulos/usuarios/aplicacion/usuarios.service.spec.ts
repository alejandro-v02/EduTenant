import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { RolUsuario } from '../../../compartido/tipos/rol.enum';
import { crearDoble } from '../../../pruebas/dobles';
import { crearUsuario, DATOS_PERFIL_COMPLETO } from '../../../pruebas/fabricas';
import { UsuarioRepositorio } from '../dominio/usuario.repositorio';
import { UsuariosService } from './usuarios.service';

const INSTITUCION = 'institucion-1';

describe('UsuariosService', () => {
  let repositorio: jest.Mocked<UsuarioRepositorio>;
  let servicio: UsuariosService;

  beforeEach(() => {
    repositorio = crearDoble<UsuarioRepositorio>(
      'crear',
      'buscarPorEmail',
      'buscarPorIdEnInstitucion',
      'listarPorInstitucionYRol',
      'listarEstudiantesDeProfesor',
      'actualizarPerfil',
      'actualizarActivo',
      'actualizarPasswordHash',
    );
    servicio = new UsuariosService(repositorio);
    repositorio.buscarPorIdEnInstitucion.mockResolvedValue(crearUsuario());
    repositorio.actualizarPerfil.mockResolvedValue(crearUsuario({ apellido: 'Gómez' }));
  });

  describe('actualizar', () => {
    const actualizar = (datos: object) => servicio.actualizar(INSTITUCION, 'usuario-1', datos);

    it('busca al usuario dentro de la institución y aplica sólo lo enviado', async () => {
      const resultado = await actualizar({ apellido: 'Gómez' });

      expect(repositorio.buscarPorIdEnInstitucion).toHaveBeenCalledWith('usuario-1', INSTITUCION);
      expect(repositorio.actualizarPerfil).toHaveBeenCalledWith('usuario-1', { apellido: 'Gómez' });
      expect(resultado).not.toHaveProperty('passwordHash');
    });

    it('convierte la fecha de nacimiento', async () => {
      await actualizar({ fechaNacimiento: '2010-05-20' });

      expect(repositorio.actualizarPerfil).toHaveBeenCalledWith('usuario-1', {
        fechaNacimiento: new Date('2010-05-20'),
      });
    });

    it('responde que no existe si es de otra institución', async () => {
      repositorio.buscarPorIdEnInstitucion.mockResolvedValue(null);

      await expect(actualizar({ apellido: 'X' })).rejects.toThrow(NotFoundException);
      expect(repositorio.actualizarPerfil).not.toHaveBeenCalled();
    });

    it.each([RolUsuario.COORDINADOR, RolUsuario.SUPERADMINISTRADOR])('no permite editar a un %s', async (rol) => {
      repositorio.buscarPorIdEnInstitucion.mockResolvedValue(crearUsuario({ rol }));

      await expect(actualizar({ apellido: 'X' })).rejects.toThrow(ForbiddenException);
    });

    it('rechaza un correo que ya usa otra persona', async () => {
      repositorio.buscarPorEmail.mockResolvedValue(crearUsuario({ id: 'otro' }));

      await expect(actualizar({ email: 'ocupado@prueba.test' })).rejects.toThrow(ConflictException);
    });

    it('permite reenviar su propio correo sin cambios', async () => {
      await actualizar({ ...DATOS_PERFIL_COMPLETO, email: 'ana@prueba.test' });

      expect(repositorio.buscarPorEmail).not.toHaveBeenCalled();
      expect(repositorio.actualizarPerfil).toHaveBeenCalled();
    });

    it.each(['nombre', 'email'])('no permite dejar vacío el campo %s', async (campo) => {
      await expect(actualizar({ [campo]: null })).rejects.toThrow(BadRequestException);
    });
  });

  describe('cambiarEstado', () => {
    it.each([true, false])('pone activo=%s a un usuario de la institución', async (activo) => {
      repositorio.actualizarActivo.mockResolvedValue(crearUsuario({ activo }));

      const resultado = await servicio.cambiarEstado(INSTITUCION, 'usuario-1', activo);

      expect(repositorio.buscarPorIdEnInstitucion).toHaveBeenCalledWith('usuario-1', INSTITUCION);
      expect(repositorio.actualizarActivo).toHaveBeenCalledWith('usuario-1', activo);
      expect(resultado.activo).toBe(activo);
    });

    it('no existe en otra institución', async () => {
      repositorio.buscarPorIdEnInstitucion.mockResolvedValue(null);

      await expect(servicio.cambiarEstado(INSTITUCION, 'x', false)).rejects.toThrow(NotFoundException);
    });

    it.each([RolUsuario.COORDINADOR, RolUsuario.SUPERADMINISTRADOR])('no permite desactivar a un %s', async (rol) => {
      repositorio.buscarPorIdEnInstitucion.mockResolvedValue(crearUsuario({ rol }));

      await expect(servicio.cambiarEstado(INSTITUCION, 'x', false)).rejects.toThrow(ForbiddenException);
      expect(repositorio.actualizarActivo).not.toHaveBeenCalled();
    });
  });

  describe('restablecerClave', () => {
    it('cambia la clave de un estudiante de la institución', async () => {
      await servicio.restablecerClave(INSTITUCION, 'usuario-1', 'Nueva12345');

      expect(repositorio.actualizarPasswordHash).toHaveBeenCalledWith('usuario-1', expect.any(String));
    });

    it('no permite cambiar la de un coordinador', async () => {
      repositorio.buscarPorIdEnInstitucion.mockResolvedValue(crearUsuario({ rol: RolUsuario.COORDINADOR }));

      await expect(servicio.restablecerClave(INSTITUCION, 'usuario-1', 'Nueva12345')).rejects.toThrow(
        ForbiddenException,
      );
      expect(repositorio.actualizarPasswordHash).not.toHaveBeenCalled();
    });
  });
});
