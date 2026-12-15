import { act, renderHook } from '@testing-library/react';
import { AxiosError } from 'axios';
import type { AxiosResponse } from 'axios';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import clienteApi from '../servicios/clienteApi';
import { iniciarSesion } from '../servicios/serviciosAuth';
import { establecerToken, obtenerToken } from '../servicios/tokenStore';
import type { RespuestaLogin, UsuarioSesion } from '../tipos/tipos';
import { SesionProvider } from './SesionContext';
import { useSesion } from './useSesion';

vi.mock('../servicios/serviciosAuth', () => ({ iniciarSesion: vi.fn() }));

const usuario: UsuarioSesion = {
  id: 'usuario-1',
  nombre: 'Ana',
  apellido: null,
  email: 'ana@prueba.test',
  rol: 'profesor',
  institucionId: 'institucion-1',
  perfilCompleto: false,
};
const respuesta: RespuestaLogin = { tokenAcceso: 'token-abc', usuario };

const envoltura = ({ children }: { children: ReactNode }) => <SesionProvider>{children}</SesionProvider>;
const renderizarSesion = () => renderHook(() => useSesion(), { wrapper: envoltura });

describe('SesionProvider', () => {
  beforeEach(() => {
    establecerToken(null);
    vi.mocked(iniciarSesion).mockReset();
  });

  it('empieza sin sesión', () => {
    const { result } = renderizarSesion();

    expect(result.current).toMatchObject({
      usuario: null,
      rol: null,
      institucionId: null,
      token: null,
      cargando: false,
    });
  });

  it('al iniciar sesión guarda el usuario y deja el token disponible para la API', async () => {
    vi.mocked(iniciarSesion).mockResolvedValue(respuesta);
    const { result } = renderizarSesion();

    let devuelto: UsuarioSesion | undefined;
    await act(async () => {
      devuelto = await result.current.login('ana@prueba.test', 'Clave12345');
    });

    expect(iniciarSesion).toHaveBeenCalledWith('ana@prueba.test', 'Clave12345');
    expect(devuelto).toEqual(usuario);
    expect(result.current).toMatchObject({
      usuario,
      rol: 'profesor',
      institucionId: 'institucion-1',
      token: 'token-abc',
    });
    expect(obtenerToken()).toBe('token-abc');
  });

  it('indica que está cargando mientras espera la respuesta', async () => {
    let resolver: (valor: RespuestaLogin) => void = () => undefined;
    vi.mocked(iniciarSesion).mockReturnValue(new Promise((resolve) => (resolver = resolve)));
    const { result } = renderizarSesion();

    let pendiente: Promise<UsuarioSesion> = Promise.resolve(usuario);
    act(() => {
      pendiente = result.current.login('ana@prueba.test', 'Clave12345');
    });
    expect(result.current.cargando).toBe(true);

    await act(async () => {
      resolver(respuesta);
      await pendiente;
    });
    expect(result.current.cargando).toBe(false);
  });

  it('si las credenciales fallan no queda sesión y propaga el error', async () => {
    vi.mocked(iniciarSesion).mockRejectedValue(new Error('Credenciales inválidas'));
    const { result } = renderizarSesion();

    await act(async () => {
      await expect(result.current.login('ana@prueba.test', 'mala')).rejects.toThrow('Credenciales inválidas');
    });

    expect(result.current).toMatchObject({ usuario: null, token: null, cargando: false });
    expect(obtenerToken()).toBeNull();
  });

  it('al cerrar sesión olvida al usuario y el token', async () => {
    vi.mocked(iniciarSesion).mockResolvedValue(respuesta);
    const { result } = renderizarSesion();
    await act(async () => {
      await result.current.login('ana@prueba.test', 'Clave12345');
    });

    act(() => result.current.logout());

    expect(result.current).toMatchObject({ usuario: null, rol: null, token: null });
    expect(obtenerToken()).toBeNull();
  });

  it('actualiza los datos del usuario sin perder el resto de la sesión', async () => {
    vi.mocked(iniciarSesion).mockResolvedValue(respuesta);
    const { result } = renderizarSesion();
    await act(async () => {
      await result.current.login('ana@prueba.test', 'Clave12345');
    });

    act(() => result.current.actualizarUsuarioSesion({ perfilCompleto: true, apellido: 'Gómez' }));

    expect(result.current.usuario).toEqual({ ...usuario, perfilCompleto: true, apellido: 'Gómez' });
    expect(result.current.token).toBe('token-abc');
  });

  it('reemplaza el token sin perder la sesión cuando la API entrega uno nuevo', async () => {
    vi.mocked(iniciarSesion).mockResolvedValue(respuesta);
    const { result } = renderizarSesion();
    await act(async () => {
      await result.current.login('ana@prueba.test', 'Clave12345');
    });

    act(() => result.current.actualizarToken('token-nuevo'));

    expect(result.current.token).toBe('token-nuevo');
    expect(obtenerToken()).toBe('token-nuevo');
    expect(result.current.usuario).toEqual(usuario);
  });

  it('no inventa una sesión al actualizar el usuario si nadie ha iniciado sesión', () => {
    const { result } = renderizarSesion();

    act(() => result.current.actualizarUsuarioSesion({ perfilCompleto: true }));

    expect(result.current.usuario).toBeNull();
  });

  describe('cuando la API responde 401', () => {
    const adaptadorOriginal = clienteApi.defaults.adapter;

    afterEach(() => {
      clienteApi.defaults.adapter = adaptadorOriginal;
    });

    it('cierra la sesión', async () => {
      vi.mocked(iniciarSesion).mockResolvedValue(respuesta);
      clienteApi.defaults.adapter = async (config) => {
        const noAutorizado = { data: {}, status: 401, statusText: '', headers: {}, config } as AxiosResponse;
        throw new AxiosError('fallo', 'ERR_BAD_REQUEST', config, undefined, noAutorizado);
      };
      const { result } = renderizarSesion();
      await act(async () => {
        await result.current.login('ana@prueba.test', 'Clave12345');
      });
      expect(result.current.usuario).not.toBeNull();

      await act(async () => {
        await clienteApi.get('/cursos').catch(() => undefined);
      });

      expect(result.current.usuario).toBeNull();
      expect(obtenerToken()).toBeNull();
    });
  });
});

describe('useSesion', () => {
  it('exige estar dentro de un SesionProvider', () => {
    const consola = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => renderHook(() => useSesion())).toThrow('useSesion debe usarse dentro de un SesionProvider');

    consola.mockRestore();
  });
});
