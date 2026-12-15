import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { LIMITADOR_LOGIN, LIMITADOR_RECUPERACION } from '../../../../compartido/limitador/limitador.constantes';
import { LimitadorGuard } from '../../../../compartido/limitador/limitador.guard';
import { AutenticacionService } from '../../aplicacion/autenticacion.service';
import { SesionesService } from '../../aplicacion/sesiones.service';
import { CookieDeSesion } from '../cookie/cookie-sesion';
import { OrigenPermitidoGuard } from '../guards/origen-permitido.guard';
import { LoginDto } from '../dto/login.dto';
import { RestablecerClaveTokenDto } from '../dto/restablecer-clave-token.dto';
import { SolicitarRecuperacionDto } from '../dto/solicitar-recuperacion.dto';

/** Cada ruta se cuenta aparte, por cliente: el login con su límite y la recuperación con el suyo. */
@Controller('autenticacion')
@UseGuards(LimitadorGuard)
export class AutenticacionController {
  constructor(
    private readonly autenticacionService: AutenticacionService,
    private readonly sesionesService: SesionesService,
    private readonly cookie: CookieDeSesion,
  ) {}

  @Post('login')
  @SkipThrottle({ [LIMITADOR_RECUPERACION]: true })
  @HttpCode(HttpStatus.OK)
  async iniciarSesion(@Body() dto: LoginDto, @Res({ passthrough: true }) respuesta: Response) {
    const sesion = await this.autenticacionService.iniciarSesion(dto.email, dto.clave);
    this.cookie.escribir(respuesta, await this.sesionesService.abrir(sesion.usuario.id));
    return sesion;
  }

  /** Devuelve un token de acceso nuevo a quien tenga una sesión abierta, sin pedir la contraseña. */
  @Post('refrescar')
  @UseGuards(OrigenPermitidoGuard)
  @SkipThrottle({ [LIMITADOR_LOGIN]: true, [LIMITADOR_RECUPERACION]: true })
  @HttpCode(HttpStatus.OK)
  async refrescar(@Req() solicitud: Request, @Res({ passthrough: true }) respuesta: Response) {
    const { usuario, sesion } = await this.sesionesService.renovar(this.cookie.leer(solicitud));
    this.cookie.escribir(respuesta, sesion);
    return this.autenticacionService.describirSesion(usuario);
  }

  @Post('cerrar-sesion')
  @UseGuards(OrigenPermitidoGuard)
  @SkipThrottle({ [LIMITADOR_LOGIN]: true, [LIMITADOR_RECUPERACION]: true })
  @HttpCode(HttpStatus.NO_CONTENT)
  async cerrarSesion(@Req() solicitud: Request, @Res({ passthrough: true }) respuesta: Response): Promise<void> {
    await this.sesionesService.cerrar(this.cookie.leer(solicitud));
    this.cookie.borrar(respuesta);
  }

  @Post('olvide-clave')
  @SkipThrottle({ [LIMITADOR_LOGIN]: true })
  @HttpCode(HttpStatus.NO_CONTENT)
  async solicitarRecuperacion(@Body() dto: SolicitarRecuperacionDto): Promise<void> {
    await this.autenticacionService.solicitarRecuperacion(dto.email);
  }

  @Post('restablecer-clave')
  @SkipThrottle({ [LIMITADOR_LOGIN]: true })
  @HttpCode(HttpStatus.NO_CONTENT)
  async restablecerClave(@Body() dto: RestablecerClaveTokenDto): Promise<void> {
    await this.autenticacionService.restablecerConToken(dto.token, dto.claveNueva);
  }
}
