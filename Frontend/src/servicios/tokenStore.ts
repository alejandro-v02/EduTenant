import type { RespuestaLogin } from '../tipos/tipos';

/**
 * Guarda el token de acceso en memoria (variable de módulo), nunca en localStorage/sessionStorage.
 * SesionContext es la única fuente de verdad para React; este módulo permite que el
 * interceptor de Axios (fuera del árbol de React) acceda al token vigente.
 */
let tokenActual: string | null = null;
let manejadorExpiracion: (() => void) | null = null;
let manejadorRenovacion: ((sesion: RespuestaLogin) => void) | null = null;
/** Cambia cada vez que se cierra la sesión: permite descartar renovaciones que llegan tarde. */
let generacion = 0;

export function establecerToken(token: string | null): void {
  if (token === null) generacion++;
  tokenActual = token;
}

export function obtenerToken(): string | null {
  return tokenActual;
}

export function registrarManejadorExpiracion(manejador: () => void): void {
  manejadorExpiracion = manejador;
}

export function notificarExpiracion(): void {
  manejadorExpiracion?.();
}

export function obtenerGeneracion(): number {
  return generacion;
}

export function registrarManejadorRenovacion(manejador: (sesion: RespuestaLogin) => void): void {
  manejadorRenovacion = manejador;
}

export function notificarRenovacion(sesion: RespuestaLogin): void {
  manejadorRenovacion?.(sesion);
}
