import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { LIMITADOR_LOGIN, LIMITADOR_RECUPERACION } from '../../../../compartido/limitador/limitador.constantes';
import { LimitadorGuard } from '../../../../compartido/limitador/limitador.guard';
import { AutenticacionService } from '../../aplicacion/autenticacion.service';
import { LoginDto } from '../dto/login.dto';
import { RestablecerClaveTokenDto } from '../dto/restablecer-clave-token.dto';
import { SolicitarRecuperacionDto } from '../dto/solicitar-recuperacion.dto';

/** Cada ruta se cuenta aparte, por cliente: el login con su límite y la recuperación con el suyo. */
@Controller('autenticacion')
@UseGuards(LimitadorGuard)
export class AutenticacionController {
  constructor(private readonly autenticacionService: AutenticacionService) {}

  @Post('login')
  @SkipThrottle({ [LIMITADOR_RECUPERACION]: true })
  @HttpCode(HttpStatus.OK)
  iniciarSesion(@Body() dto: LoginDto) {
    return this.autenticacionService.iniciarSesion(dto.email, dto.clave);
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
