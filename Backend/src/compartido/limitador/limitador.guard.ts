import { ExecutionContext, HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ThrottlerGuard, ThrottlerLimitDetail } from '@nestjs/throttler';

/** Igual que ThrottlerGuard, pero con un mensaje claro para el usuario. */
@Injectable()
export class LimitadorGuard extends ThrottlerGuard {
  protected async throwThrottlingException(contexto: ExecutionContext, detalle: ThrottlerLimitDetail): Promise<void> {
    // Con limitadores con nombre, la clase base sólo pone cabeceras con sufijo (Retry-After-login):
    // aquí se publica la estándar para que cualquier cliente sepa cuánto esperar.
    const respuesta = contexto.switchToHttp().getResponse<{ header(nombre: string, valor: string): void }>();
    respuesta.header('Retry-After', String(Math.max(Math.ceil(detalle.timeToBlockExpire), 1)));

    throw new HttpException(
      'Demasiados intentos. Espera un momento antes de volver a intentarlo.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
