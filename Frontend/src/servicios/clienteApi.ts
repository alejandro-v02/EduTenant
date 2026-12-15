import axios from 'axios';
import type { AxiosError } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import {
  establecerToken,
  notificarExpiracion,
  notificarRenovacion,
  obtenerGeneracion,
  obtenerToken,
} from './tokenStore';
import type { RespuestaLogin } from '../tipos/tipos';

const clienteApi = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api',
  // Necesario para que el navegador envíe y reciba la cookie de renovación de sesión.
  withCredentials: true,
});

clienteApi.interceptors.request.use((config) => {
  const token = obtenerToken();
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

let renovacionEnCurso: Promise<RespuestaLogin> | null = null;

/**
 * Pide un token de acceso nuevo usando la cookie de sesión. Las llamadas simultáneas comparten
 * una sola petición: cada renovación cambia la cookie, así que no deben competir entre sí.
 */
export function renovarSesion(): Promise<RespuestaLogin> {
  renovacionEnCurso ??= (async () => {
    const generacion = obtenerGeneracion();
    const { data } = await clienteApi.post<RespuestaLogin>('/autenticacion/refrescar');
    if (generacion !== obtenerGeneracion()) {
      throw new Error('La sesión se cerró mientras se renovaba');
    }
    establecerToken(data.tokenAcceso);
    notificarRenovacion(data);
    return data;
  })().finally(() => {
    renovacionEnCurso = null;
  });
  return renovacionEnCurso;
}

type SolicitudReintentable = InternalAxiosRequestConfig & { reintentada?: boolean };

clienteApi.interceptors.response.use(
  (respuesta) => respuesta,
  async (error: AxiosError) => {
    const solicitud = error.config as SolicitudReintentable | undefined;
    // Un 401 del propio ingreso o de la renovación no significa que la sesión haya expirado.
    if (error.response?.status === 401 && !solicitud?.url?.startsWith('/autenticacion/')) {
      if (solicitud && !solicitud.reintentada && obtenerToken()) {
        solicitud.reintentada = true;
        const renovada = await renovarSesion().then(
          () => true,
          () => false,
        );
        if (renovada) return clienteApi(solicitud);
      }
      notificarExpiracion();
    }
    return Promise.reject(error);
  },
);

interface RespuestaErrorApi {
  message?: string | string[];
}

export function extraerMensajeError(error: unknown, mensajePorDefecto = 'Ocurrió un error inesperado.'): string {
  if (axios.isAxiosError(error)) {
    const datos = error.response?.data as RespuestaErrorApi | undefined;
    if (Array.isArray(datos?.message)) {
      const mensajes = datos.message.filter((mensaje) => mensaje.trim());
      if (mensajes.length > 0) return mensajes.join('. ');
    }
    if (typeof datos?.message === 'string' && datos.message.trim()) return datos.message;
  }
  return mensajePorDefecto;
}

export default clienteApi;
