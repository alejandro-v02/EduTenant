import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RolUsuario } from '../../../../compartido/tipos/rol.enum';
import { crearDoble } from '../../../../pruebas/dobles';
import { crearUsuario } from '../../../../pruebas/fabricas';
import { InstitucionRepositorio } from '../../../instituciones/dominio/institucion.repositorio';
import { UsuarioRepositorio } from '../../../usuarios/dominio/usuario.repositorio';
import { JwtStrategy } from './jwt.strategy';

const PAYLOAD = { sub: 'usuario-1', institucionId: 'otra-institucion', rol: RolUsuario.COORDINADOR };

describe('JwtStrategy', () => {
  let usuarios: jest.Mocked<UsuarioRepositorio>;
  let instituciones: jest.Mocked<InstitucionRepositorio>;
  let estrategia: JwtStrategy;

  beforeEach(() => {
    usuarios = crearDoble<UsuarioRepositorio>('buscarPorId');
    instituciones = crearDoble<InstitucionRepositorio>('buscarPorId');
    const configuracion = { get: () => 'secreto-de-prueba' } as unknown as ConfigService;
    estrategia = new JwtStrategy(configuracion, usuarios, instituciones);

    usuarios.buscarPorId.mockResolvedValue(crearUsuario());
    instituciones.buscarPorId.mockResolvedValue({ activo: true } as never);
  });

  it('toma la institución y el rol de la base de datos, no del token', async () => {
    await expect(estrategia.validate(PAYLOAD)).resolves.toEqual({
      id: 'usuario-1',
      institucionId: 'institucion-1',
      rol: RolUsuario.ESTUDIANTE,
    });
  });

  it.each([
    ['ya no existe', null],
    ['está inactivo', crearUsuario({ activo: false })],
  ])('rechaza el token si el usuario %s', async (_caso, usuario) => {
    usuarios.buscarPorId.mockResolvedValue(usuario);

    await expect(estrategia.validate(PAYLOAD)).rejects.toThrow(UnauthorizedException);
  });

  it('rechaza los tokens firmados antes del último cambio de contraseña', async () => {
    usuarios.buscarPorId.mockResolvedValue(crearUsuario({ versionSesion: 2 }));

    await expect(estrategia.validate({ ...PAYLOAD, version: 1 })).rejects.toThrow('La sesión ya no es válida');
    await expect(estrategia.validate(PAYLOAD)).rejects.toThrow(UnauthorizedException);
    await expect(estrategia.validate({ ...PAYLOAD, version: 2 })).resolves.toMatchObject({ id: 'usuario-1' });
  });

  it('rechaza el token si la institución está inactiva', async () => {
    instituciones.buscarPorId.mockResolvedValue({ activo: false } as never);

    await expect(estrategia.validate(PAYLOAD)).rejects.toThrow('La institución está inactiva');
  });

  it('no consulta ninguna institución para el superadministrador', async () => {
    usuarios.buscarPorId.mockResolvedValue(crearUsuario({ institucionId: null, rol: RolUsuario.SUPERADMINISTRADOR }));

    await expect(estrategia.validate(PAYLOAD)).resolves.toMatchObject({ institucionId: null });
    expect(instituciones.buscarPorId).not.toHaveBeenCalled();
  });
});
