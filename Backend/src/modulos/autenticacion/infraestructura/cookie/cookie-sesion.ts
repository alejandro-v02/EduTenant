import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CookieOptions, Request, Response } from 'express';
import { SesionAbierta } from '../../aplicacion/sesiones.service';

export const NOMBRE_COOKIE_SESION = 'skolar_refresco';

/** El token de renovación viaja sólo en una cookie que JavaScript no puede leer. */
@Injectable()
export class CookieDeSesion {
  constructor(private readonly configService: ConfigService) {}

  escribir(respuesta: Response, sesion: SesionAbierta): void {
    respuesta.cookie(NOMBRE_COOKIE_SESION, sesion.token, { ...this.opciones(), expires: sesion.expiraEn });
  }

  borrar(respuesta: Response): void {
    respuesta.clearCookie(NOMBRE_COOKIE_SESION, this.opciones());
  }

  leer(solicitud: Request): string | null {
    const prefijo = `${NOMBRE_COOKIE_SESION}=`;
    const cookie = (solicitud.headers.cookie ?? '')
      .split(';')
      .map((parte) => parte.trim())
      .find((parte) => parte.startsWith(prefijo));
    return cookie?.slice(prefijo.length) || null;
  }

  private opciones(): CookieOptions {
    const sameSite = this.configService.getOrThrow<'lax' | 'strict' | 'none'>('sesion.sameSite');
    return {
      httpOnly: true,
      // Los navegadores exigen Secure con SameSite=None.
      secure: sameSite === 'none' || this.configService.get<boolean>('sesion.soloHttps') === true,
      sameSite,
      // La cookie sólo se envía a las rutas de autenticación.
      path: '/api/autenticacion',
    };
  }
}
