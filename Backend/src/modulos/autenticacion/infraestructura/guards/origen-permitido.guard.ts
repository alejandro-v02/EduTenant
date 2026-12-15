import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request } from 'express';

/**
 * Protege de CSRF las rutas que se autentican con cookie: un navegador siempre envía Origin en
 * un POST entre orígenes, así que se rechaza si no es uno de los autorizados.
 */
@Injectable()
export class OrigenPermitidoGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(contexto: ExecutionContext): boolean {
    const origen = contexto.switchToHttp().getRequest<Request>().headers.origin;
    if (origen && !this.configService.getOrThrow<string[]>('cors.origenes').includes(origen)) {
      throw new ForbiddenException('Origen no autorizado');
    }
    return true;
  }
}
