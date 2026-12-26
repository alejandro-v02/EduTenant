import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { Roles } from '../../../../compartido/decoradores/roles.decorator';
import { JwtAuthGuard } from '../../../../compartido/guards/jwt-auth.guard';
import { RolesGuard } from '../../../../compartido/guards/roles.guard';
import { RolUsuario } from '../../../../compartido/tipos/rol.enum';
import { SuperadministradorService } from '../../aplicacion/superadministrador.service';
import { ActualizarInstitucionAdminDto } from '../dto/actualizar-institucion-admin.dto';
import { CambiarEstadoInstitucionDto } from '../dto/cambiar-estado-institucion.dto';
import { CrearInstitucionDto } from '../dto/crear-institucion.dto';

/**
 * Único controller que opera entre instituciones. No usa InstitucionGuard:
 * el superadministrador no pertenece a ninguna (institucionId nulo en su JWT).
 */
@Controller('superadministrador')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(RolUsuario.SUPERADMINISTRADOR)
export class SuperadministradorController {
  constructor(private readonly superadministradorService: SuperadministradorService) {}

  @Post('instituciones')
  crearInstitucion(@Body() dto: CrearInstitucionDto) {
    return this.superadministradorService.crearInstitucionConCoordinador(dto);
  }

  @Get('instituciones')
  listarInstituciones() {
    return this.superadministradorService.listarInstituciones();
  }

  @Patch('instituciones/:id')
  actualizarInstitucion(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActualizarInstitucionAdminDto) {
    return this.superadministradorService.actualizarInstitucion(id, dto);
  }

  @Patch('instituciones/:id/activo')
  cambiarEstadoInstitucion(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CambiarEstadoInstitucionDto) {
    return this.superadministradorService.cambiarEstadoInstitucion(id, dto.activo);
  }

  @Get('instituciones/:id')
  obtenerInstitucion(@Param('id', ParseUUIDPipe) id: string) {
    return this.superadministradorService.obtenerInstitucion(id);
  }
}
