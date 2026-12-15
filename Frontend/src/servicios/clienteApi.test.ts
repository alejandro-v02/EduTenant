import axios, { AxiosError } from 'axios';
import type { AxiosResponse, InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import clienteApi, { extraerMensajeError, renovarSesion } from './clienteApi';
import { establecerToken, notificarExpiracion, obtenerToken, registrarManejadorExpiracion } from './tokenStore';

function errorHttp(status: number, data: unknown): AxiosError {
  return new AxiosError('fallo', 'ERR_BAD_REQUEST', undefined, undefined, { status, data } as AxiosResponse);
}

describe('extraerMensajeError', () => {
  it('usa el mensaje de texto que envía la API', () => {
    expect(extraerMensajeError(errorHttp(409, { message: 'Ya existe un usuario con ese email' }))).toBe(
      'Ya existe un usuario con ese email',
    );
  });

  it('une con puntos los mensajes de validación', () => {
    const error = errorHttp(400, { message: ['email debe ser un correo', 'clave es muy corta'] });

    expect(extraerMensajeError(error)).toBe('email debe ser un correo. clave es muy corta');
  });

  it('descarta los mensajes de validación en blanco', () => {
    expect(extraerMensajeError(errorHttp(400, { message: ['', '  ', 'clave es muy corta'] }))).toBe(
      'clave es muy corta',
    );
  });

  it.each([
    ['un texto vacío', { message: '' }],
    ['un texto en blanco', { message: '   ' }],
    ['una lista sin mensajes útiles', { message: ['', ' '] }],
    ['una respuesta sin mensaje', {}],
    ['una respuesta sin cuerpo', undefined],
  ])('recurre al mensaje por defecto con %s', (_caso, datos) => {
    expect(extraerMensajeError(errorHttp(500, datos), 'No se pudo guardar.')).toBe('No se pudo guardar.');
  });

  it('también recurre al mensaje por defecto con errores que no son de la API', () => {
    expect(extraerMensajeError(new Error('boom'), 'Algo salió mal.')).toBe('Algo salió mal.');
    expect(extraerMensajeError('texto', 'Algo salió mal.')).toBe('Algo salió mal.');
    expect(extraerMensajeError(undefined)).toBe('Ocurrió un error inesperado.');
  });
});

describe('clienteApi', () => {
  const adaptadorOriginal = clienteApi.defaults.adapter;
  let solicitudes: InternalAxiosRequestConfig[];

  const responder = (status: number) => {
    clienteApi.defaults.adapter = async (config) => {
      solicitudes.push(config);
      const respuesta = { data: {}, status, statusText: '', headers: {}, config } as AxiosResponse;
      if (status >= 400) {
        throw new AxiosError('fallo', 'ERR_BAD_REQUEST', config, undefined, respuesta);
      }
      return respuesta;
    };
  };

  beforeEach(() => {
    solicitudes = [];
    establecerToken(null);
    registrarManejadorExpiracion(() => undefined);
  });

  afterEach(() => {
    clienteApi.defaults.adapter = adaptadorOriginal;
  });

  it('envía el token de la sesión en cada petición', async () => {
    responder(200);
    establecerToken('token-123');

    await clienteApi.get('/cursos');

    expect(solicitudes[0].headers.get('Authorization')).toBe('Bearer token-123');
  });

  it('no envía credenciales cuando no hay sesión', async () => {
    responder(200);

    await clienteApi.get('/autenticacion/login');

    expect(solicitudes[0].headers.has('Authorization')).toBe(false);
  });

  it('avisa que la sesión expiró cuando la API responde 401', async () => {
    const alExpirar = vi.fn();
    registrarManejadorExpiracion(alExpirar);
    responder(401);

    await expect(clienteApi.get('/cursos')).rejects.toSatisfy((error) => axios.isAxiosError(error));

    expect(alExpirar).toHaveBeenCalledTimes(1);
  });

  it.each([400, 403, 404, 409, 500])('no cierra la sesión cuando la API responde %s', async (status) => {
    const alExpirar = vi.fn();
    registrarManejadorExpiracion(alExpirar);
    responder(status);

    await expect(clienteApi.get('/cursos')).rejects.toBeDefined();

    expect(alExpirar).not.toHaveBeenCalled();
  });
});

describe('renovación de la sesión', () => {
  const adaptadorOriginal = clienteApi.defaults.adapter;
  let rutas: string[];
  let renovacionFalla: boolean;
  let alExpirar: Mock<() => void>;

  /** API simulada: el token 'viejo' ya no vale; la renovación entrega 'nuevo'. */
  beforeEach(() => {
    rutas = [];
    renovacionFalla = false;
    alExpirar = vi.fn<() => void>();
    registrarManejadorExpiracion(alExpirar);
    establecerToken('viejo');
    clienteApi.defaults.adapter = async (config) => {
      rutas.push(config.url ?? '');
      const responder = (status: number, data: unknown = {}) => {
        const respuesta = { data, status, statusText: '', headers: {}, config } as AxiosResponse;
        if (status >= 400) throw new AxiosError('fallo', 'ERR_BAD_REQUEST', config, undefined, respuesta);
        return respuesta;
      };
      if (config.url === '/autenticacion/refrescar') {
        return renovacionFalla ? responder(401) : responder(200, { tokenAcceso: 'nuevo', usuario: {} });
      }
      return config.headers.get('Authorization') === 'Bearer nuevo' ? responder(200, 'listo') : responder(401);
    };
  });

  afterEach(() => {
    clienteApi.defaults.adapter = adaptadorOriginal;
  });

  it('envía las cookies para poder renovar', () => {
    expect(clienteApi.defaults.withCredentials).toBe(true);
  });

  it('ante un 401 renueva el token y repite la petición sin que el usuario lo note', async () => {
    const respuesta = await clienteApi.get('/cursos');

    expect(respuesta.data).toBe('listo');
    expect(rutas).toEqual(['/cursos', '/autenticacion/refrescar', '/cursos']);
    expect(obtenerToken()).toBe('nuevo');
    expect(alExpirar).not.toHaveBeenCalled();
  });

  it('varias peticiones que fallan a la vez comparten una sola renovación', async () => {
    await Promise.all([clienteApi.get('/cursos'), clienteApi.get('/notas/mias'), clienteApi.get('/perfil')]);

    expect(rutas.filter((ruta) => ruta === '/autenticacion/refrescar')).toHaveLength(1);
  });

  it('si no se puede renovar, da la sesión por expirada y devuelve el error original', async () => {
    renovacionFalla = true;

    await expect(clienteApi.get('/cursos')).rejects.toMatchObject({ response: { status: 401 } });

    expect(alExpirar).toHaveBeenCalledTimes(1);
    expect(rutas).toEqual(['/cursos', '/autenticacion/refrescar']);
  });

  it('un 401 al ingresar no intenta renovar ni expira la sesión', async () => {
    await expect(clienteApi.post('/autenticacion/login', {})).rejects.toBeDefined();

    expect(rutas).toEqual(['/autenticacion/login']);
    expect(alExpirar).not.toHaveBeenCalled();
  });

  it('descarta una renovación que llega después de cerrar la sesión', async () => {
    const pendiente = renovarSesion();
    establecerToken(null);

    await expect(pendiente).rejects.toThrow('La sesión se cerró mientras se renovaba');
    expect(obtenerToken()).toBeNull();
  });
});

describe('tokenStore', () => {
  beforeEach(() => establecerToken(null));

  it('guarda y olvida el token en memoria', () => {
    expect(obtenerToken()).toBeNull();

    establecerToken('abc');
    expect(obtenerToken()).toBe('abc');

    establecerToken(null);
    expect(obtenerToken()).toBeNull();
  });

  it('nunca escribe el token en el almacenamiento del navegador', () => {
    establecerToken('secreto');

    expect(JSON.stringify({ ...localStorage })).not.toContain('secreto');
    expect(JSON.stringify({ ...sessionStorage })).not.toContain('secreto');
  });

  it('notificarExpiracion llama al último manejador registrado', () => {
    const primero = vi.fn();
    const segundo = vi.fn();
    registrarManejadorExpiracion(primero);
    registrarManejadorExpiracion(segundo);

    notificarExpiracion();

    expect(primero).not.toHaveBeenCalled();
    expect(segundo).toHaveBeenCalledTimes(1);
  });
});
