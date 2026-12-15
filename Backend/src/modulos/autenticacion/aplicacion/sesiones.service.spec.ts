import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { crearUsuario } from '../../../pruebas/fabricas';
import { crearDoble } from '../../../pruebas/dobles';
import { InstitucionRepositorio } from '../../instituciones/dominio/institucion.repositorio';
import { UsuarioRepositorio } from '../../usuarios/dominio/usuario.repositorio';
import { Sesion, SesionRepositorio } from '../dominio/sesion.repositorio';
import { GRACIA_REEMPLAZO_MS, SesionesService } from './sesiones.service';

const AHORA = new Date('2026-12-14T12:00:00Z');
const DIA = 24 * 60 * 60 * 1000;
const sha256 = (texto: string) => crypto.createHash('sha256').update(texto).digest('hex');
const sesionGuardada = (cambios: Partial<Sesion> = {}): Sesion => ({
  id: 'sesion-1',
  usuarioId: 'usuario-1',
  version: 0,
  expiraEn: new Date(AHORA.getTime() + DIA),
  reemplazadaEn: null,
  revocadaEn: null,
  ...cambios,
});

describe('SesionesService', () => {
  let sesiones: jest.Mocked<SesionRepositorio>;
  let usuarios: jest.Mocked<UsuarioRepositorio>;
  let instituciones: jest.Mocked<InstitucionRepositorio>;
  let servicio: SesionesService;

  beforeEach(() => {
    jest.useFakeTimers({ now: AHORA });
    sesiones = crearDoble<SesionRepositorio>(
      'crear',
      'buscarPorHash',
      'marcarReemplazada',
      'revocar',
      'revocarTodas',
      'eliminarVencidas',
    );
    usuarios = crearDoble<UsuarioRepositorio>('buscarPorId');
    instituciones = crearDoble<InstitucionRepositorio>('buscarPorId');
    const configuracion = { getOrThrow: () => 7 } as unknown as ConfigService;
    servicio = new SesionesService(sesiones, usuarios, instituciones, configuracion);

    sesiones.buscarPorHash.mockResolvedValue(sesionGuardada());
    usuarios.buscarPorId.mockResolvedValue(crearUsuario());
    instituciones.buscarPorId.mockResolvedValue({ activo: true } as never);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('al abrir guarda sólo el hash del token, con su versión y caducidad', async () => {
    usuarios.buscarPorId.mockResolvedValue(crearUsuario({ versionSesion: 3 }));

    const { token, expiraEn } = await servicio.abrir('usuario-1');

    expect(token).toMatch(/^[\w-]{64}$/);
    expect(expiraEn).toEqual(new Date(AHORA.getTime() + 7 * DIA));
    expect(sesiones.crear).toHaveBeenCalledWith({
      usuarioId: 'usuario-1',
      version: 3,
      tokenHash: sha256(token),
      expiraEn,
    });
    expect(JSON.stringify(sesiones.crear.mock.calls)).not.toContain(token);
    expect(sesiones.eliminarVencidas).toHaveBeenCalledWith('usuario-1', AHORA);
  });

  it('al renovar entrega un token distinto y marca el anterior como reemplazado', async () => {
    const { sesion, usuario } = await servicio.renovar('token-actual');

    expect(sesiones.buscarPorHash).toHaveBeenCalledWith(sha256('token-actual'));
    expect(sesiones.marcarReemplazada).toHaveBeenCalledWith('sesion-1', AHORA);
    expect(sesion.token).not.toBe('token-actual');
    expect(usuario.id).toBe('usuario-1');
  });

  it.each([
    ['no hay token', null, sesionGuardada()],
    ['el token no existe', 'x', null],
    ['está revocada', 'x', sesionGuardada({ revocadaEn: AHORA })],
    ['ha caducado', 'x', sesionGuardada({ expiraEn: AHORA })],
  ])('no renueva si %s', async (_caso, token, guardada) => {
    sesiones.buscarPorHash.mockResolvedValue(guardada);

    await expect(servicio.renovar(token)).rejects.toThrow(UnauthorizedException);
    expect(sesiones.crear).not.toHaveBeenCalled();
  });

  it.each([
    ['el usuario está inactivo', crearUsuario({ activo: false })],
    ['cambió su contraseña desde que se abrió', crearUsuario({ versionSesion: 1 })],
    ['el usuario ya no existe', null],
  ])('no renueva si %s', async (_caso, usuario) => {
    usuarios.buscarPorId.mockResolvedValue(usuario);

    await expect(servicio.renovar('x')).rejects.toThrow(UnauthorizedException);
    expect(sesiones.crear).not.toHaveBeenCalled();
  });

  it('no renueva si la institución está inactiva', async () => {
    instituciones.buscarPorId.mockResolvedValue({ activo: false } as never);

    await expect(servicio.renovar('x')).rejects.toThrow(UnauthorizedException);
  });

  it('tolera una segunda renovación casi simultánea del mismo token', async () => {
    sesiones.buscarPorHash.mockResolvedValue(
      sesionGuardada({ reemplazadaEn: new Date(AHORA.getTime() - GRACIA_REEMPLAZO_MS) }),
    );

    await expect(servicio.renovar('x')).resolves.toBeDefined();
    expect(sesiones.revocarTodas).not.toHaveBeenCalled();
  });

  it('si se reutiliza un token reemplazado hace rato, cierra todas las sesiones del usuario', async () => {
    sesiones.buscarPorHash.mockResolvedValue(
      sesionGuardada({ reemplazadaEn: new Date(AHORA.getTime() - GRACIA_REEMPLAZO_MS - 1) }),
    );

    await expect(servicio.renovar('x')).rejects.toThrow(UnauthorizedException);
    expect(sesiones.revocarTodas).toHaveBeenCalledWith('usuario-1', AHORA);
    expect(sesiones.crear).not.toHaveBeenCalled();
  });

  it('al cerrar revoca la sesión, y no falla si no había ninguna', async () => {
    await servicio.cerrar('x');
    expect(sesiones.revocar).toHaveBeenCalledWith('sesion-1', AHORA);

    sesiones.revocar.mockClear();
    await servicio.cerrar(null);
    expect(sesiones.revocar).not.toHaveBeenCalled();
  });
});
