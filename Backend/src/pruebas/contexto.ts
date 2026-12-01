import { ExecutionContext } from '@nestjs/common';
import { UsuarioAutenticado } from '../compartido/tipos/usuario-autenticado.interface';

/** Contexto HTTP mínimo para probar guards: la petición con su usuario y el destino de la ruta. */
export function crearContexto(
  user?: UsuarioAutenticado,
  handler: () => void = () => undefined,
  clase: new () => unknown = class {},
): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
    getHandler: () => handler,
    getClass: () => clase,
  } as unknown as ExecutionContext;
}
