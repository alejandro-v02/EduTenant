import clienteApi from './clienteApi';
import type { DatosActualizarPerfil, Usuario } from '../tipos/tipos';

/** El backend identifica al usuario por el JWT: nunca se envía un id ni institucionId aquí. */
export function obtenerMiPerfil(): Promise<Usuario> {
  return clienteApi.get<Usuario>('/perfil').then((r) => r.data);
}

export function actualizarMiPerfil(datos: DatosActualizarPerfil): Promise<Usuario> {
  return clienteApi.patch<Usuario>('/perfil', datos).then((r) => r.data);
}

/** Devuelve el token nuevo: el cambio invalida todos los anteriores, incluido el actual. */
export function cambiarMiClave(claveActual: string, claveNueva: string): Promise<{ tokenAcceso: string }> {
  return clienteApi
    .patch<{ tokenAcceso: string }>('/perfil/clave', { claveActual, claveNueva })
    .then((r) => r.data);
}
