import { Body, Controller, Get, Patch, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { UsuarioActual } from '../../../../compartido/decoradores/usuario-actual.decorator';
import { JwtAuthGuard } from '../../../../compartido/guards/jwt-auth.guard';
import { UsuarioAutenticado } from '../../../../compartido/tipos/usuario-autenticado.interface';
import { SesionesService } from '../../../autenticacion/aplicacion/sesiones.service';
import { CookieDeSesion } from '../../../autenticacion/infraestructura/cookie/cookie-sesion';
import { PerfilService } from '../../aplicacion/perfil.service';
import { ActualizarPerfilDto } from '../dto/actualizar-perfil.dto';
import { CambiarClaveDto } from '../dto/cambiar-clave.dto';

/**
 * Perfil del propio usuario autenticado, sin importar su rol o institución:
 * por eso sólo exige JwtAuthGuard (ni RolesGuard ni InstitucionGuard, que
 * excluirían al superadministrador al no tener institucionId).
 */
@Controller('perfil')
@UseGuards(JwtAuthGuard)
export class PerfilController {
  constructor(
    private readonly perfilService: PerfilService,
    private readonly sesionesService: SesionesService,
    private readonly cookie: CookieDeSesion,
  ) {}

  @Get()
  obtener(@UsuarioActual() usuario: UsuarioAutenticado) {
    return this.perfilService.obtener(usuario.id);
  }

  @Patch()
  actualizar(@UsuarioActual() usuario: UsuarioAutenticado, @Body() dto: ActualizarPerfilDto) {
    return this.perfilService.actualizar(usuario.id, dto);
  }

  @Patch('clave')
  async cambiarClave(
    @UsuarioActual() usuario: UsuarioAutenticado,
    @Body() dto: CambiarClaveDto,
    @Res({ passthrough: true }) respuesta: Response,
  ) {
    const resultado = await this.perfilService.cambiarClave(usuario.id, dto.claveActual, dto.claveNueva);
    // La sesión renovable anterior también quedó invalidada: se abre una nueva para este navegador.
    this.cookie.escribir(respuesta, await this.sesionesService.abrir(usuario.id));
    return resultado;
  }
}
