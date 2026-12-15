import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { RolUsuario } from '../../../compartido/tipos/rol.enum';
import { crearDoble } from '../../../pruebas/dobles';
import { crearUsuario, DATOS_PERFIL_COMPLETO } from '../../../pruebas/fabricas';
import { CorreoService } from '../../correo/aplicacion/correo.service';
import { InstitucionRepositorio } from '../../instituciones/dominio/institucion.repositorio';
import { UsuarioRepositorio } from '../../usuarios/dominio/usuario.repositorio';
import { AutenticacionService } from './autenticacion.service';
import { EmisorDeTokens } from './emisor-tokens';

const CLAVE = 'Clave12345';
// Coste mínimo de bcrypt: suficiente para las pruebas y mucho más rápido.
const HASH_CLAVE = bcrypt.hashSync(CLAVE, 4);
const sha256 = (texto: string) => crypto.createHash('sha256').update(texto).digest('hex');

describe('AutenticacionService', () => {
  const jwtService = new JwtService({ secret: 'secreto-de-prueba' });
  let repositorio: jest.Mocked<UsuarioRepositorio>;
  let correo: jest.Mocked<CorreoService>;
  let instituciones: jest.Mocked<InstitucionRepositorio>;
  let servicio: AutenticacionService;

  beforeEach(() => {
    repositorio = {
      buscarPorEmail: jest.fn(),
      buscarPorTokenRecuperacionValido: jest.fn(),
      guardarTokenRecuperacion: jest.fn(),
      actualizarPasswordHash: jest.fn(),
      limpiarTokenRecuperacion: jest.fn(),
    } as unknown as jest.Mocked<UsuarioRepositorio>;
    correo = { enviarRecuperacionClave: jest.fn() } as unknown as jest.Mocked<CorreoService>;
    instituciones = crearDoble<InstitucionRepositorio>('buscarPorId');
    instituciones.buscarPorId.mockResolvedValue({ activo: true } as never);
    servicio = new AutenticacionService(repositorio, new EmisorDeTokens(jwtService), correo, instituciones);
  });

  describe('iniciarSesion', () => {
    it('entrega un token con el usuario, su institución y su rol', async () => {
      repositorio.buscarPorEmail.mockResolvedValue(
        crearUsuario({ passwordHash: HASH_CLAVE, rol: RolUsuario.PROFESOR }),
      );

      const respuesta = await servicio.iniciarSesion('ana@prueba.test', CLAVE);

      await expect(jwtService.verifyAsync(respuesta.tokenAcceso)).resolves.toMatchObject({
        sub: 'usuario-1',
        institucionId: 'institucion-1',
        rol: RolUsuario.PROFESOR,
      });
      expect(respuesta.usuario).not.toHaveProperty('passwordHash');
    });

    it.each([
      ['el correo no existe', null, CLAVE],
      ['la cuenta está inactiva', crearUsuario({ passwordHash: HASH_CLAVE, activo: false }), CLAVE],
      ['la contraseña es incorrecta', crearUsuario({ passwordHash: HASH_CLAVE }), 'otra-clave'],
    ])('responde igual cuando %s', async (_caso, usuario, clave) => {
      repositorio.buscarPorEmail.mockResolvedValue(usuario);

      await expect(servicio.iniciarSesion('ana@prueba.test', clave)).rejects.toThrow(
        new UnauthorizedException('Credenciales inválidas'),
      );
    });

    it.each([RolUsuario.PROFESOR, RolUsuario.ESTUDIANTE])(
      'marca incompleto el perfil de un %s sin sus datos',
      async (rol) => {
        repositorio.buscarPorEmail.mockResolvedValue(crearUsuario({ passwordHash: HASH_CLAVE, rol }));

        const respuesta = await servicio.iniciarSesion('ana@prueba.test', CLAVE);

        expect(respuesta.usuario.perfilCompleto).toBe(false);
      },
    );

    it('marca completo el perfil de un estudiante con todos sus datos', async () => {
      repositorio.buscarPorEmail.mockResolvedValue(
        crearUsuario({ ...DATOS_PERFIL_COMPLETO, passwordHash: HASH_CLAVE }),
      );

      const respuesta = await servicio.iniciarSesion('ana@prueba.test', CLAVE);

      expect(respuesta.usuario.perfilCompleto).toBe(true);
    });

    it.each([RolUsuario.COORDINADOR, RolUsuario.SUPERADMINISTRADOR])(
      'no exige completar el perfil a un %s',
      async (rol) => {
        repositorio.buscarPorEmail.mockResolvedValue(crearUsuario({ passwordHash: HASH_CLAVE, rol }));

        const respuesta = await servicio.iniciarSesion('ana@prueba.test', CLAVE);

        expect(respuesta.usuario.perfilCompleto).toBe(true);
      },
    );
  });

  describe('institución inactiva', () => {
    const inactiva = () => instituciones.buscarPorId.mockResolvedValue({ activo: false } as never);

    it.each([
      ['está inactiva', { activo: false }],
      ['ya no existe', null],
    ])('no deja entrar cuando la institución %s', async (_caso, institucion) => {
      instituciones.buscarPorId.mockResolvedValue(institucion as never);
      repositorio.buscarPorEmail.mockResolvedValue(crearUsuario({ passwordHash: HASH_CLAVE }));

      await expect(servicio.iniciarSesion('ana@prueba.test', CLAVE)).rejects.toThrow(ForbiddenException);
      expect(instituciones.buscarPorId).toHaveBeenCalledWith('institucion-1');
    });

    it('no revela el estado a quien no conoce la contraseña', async () => {
      inactiva();
      repositorio.buscarPorEmail.mockResolvedValue(crearUsuario({ passwordHash: HASH_CLAVE }));

      await expect(servicio.iniciarSesion('ana@prueba.test', 'otra')).rejects.toThrow(UnauthorizedException);
      expect(instituciones.buscarPorId).not.toHaveBeenCalled();
    });

    it('no afecta al superadministrador, que no pertenece a ninguna', async () => {
      inactiva();
      repositorio.buscarPorEmail.mockResolvedValue(
        crearUsuario({ passwordHash: HASH_CLAVE, institucionId: null, rol: RolUsuario.SUPERADMINISTRADOR }),
      );

      await expect(servicio.iniciarSesion('admin@prueba.test', CLAVE)).resolves.toBeDefined();
    });
  });

  describe('solicitarRecuperacion', () => {
    it.each([
      ['no existe', null],
      ['está inactiva', crearUsuario({ activo: false })],
    ])('no hace nada, sin avisar, si la cuenta %s', async (_caso, usuario) => {
      repositorio.buscarPorEmail.mockResolvedValue(usuario);

      await expect(servicio.solicitarRecuperacion('ana@prueba.test')).resolves.toBeUndefined();

      expect(repositorio.guardarTokenRecuperacion).not.toHaveBeenCalled();
      expect(correo.enviarRecuperacionClave).not.toHaveBeenCalled();
    });

    it('envía el token por correo y guarda sólo su hash, válido por 30 minutos', async () => {
      jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-01T12:00:00Z'));
      repositorio.buscarPorEmail.mockResolvedValue(crearUsuario());

      await servicio.solicitarRecuperacion('ana@prueba.test');

      const [, , token] = correo.enviarRecuperacionClave.mock.calls[0];
      expect(token).toMatch(/^[0-9a-f]{64}$/);
      expect(repositorio.guardarTokenRecuperacion).toHaveBeenCalledWith(
        'usuario-1',
        sha256(token),
        new Date('2026-01-01T12:30:00Z'),
      );
    });
  });

  describe('restablecerConToken', () => {
    it('rechaza un token inválido o vencido sin cambiar la contraseña', async () => {
      repositorio.buscarPorTokenRecuperacionValido.mockResolvedValue(null);

      await expect(servicio.restablecerConToken('token', 'Nueva12345')).rejects.toThrow(UnauthorizedException);

      expect(repositorio.actualizarPasswordHash).not.toHaveBeenCalled();
    });

    it('cambia la contraseña e invalida el token usado', async () => {
      repositorio.buscarPorTokenRecuperacionValido.mockResolvedValue(crearUsuario());

      await servicio.restablecerConToken('token', 'Nueva12345');

      expect(repositorio.buscarPorTokenRecuperacionValido).toHaveBeenCalledWith(sha256('token'));
      const [id, hash] = repositorio.actualizarPasswordHash.mock.calls[0];
      expect(id).toBe('usuario-1');
      await expect(bcrypt.compare('Nueva12345', hash)).resolves.toBe(true);
      expect(repositorio.limpiarTokenRecuperacion).toHaveBeenCalledWith('usuario-1');
    });
  });
});
