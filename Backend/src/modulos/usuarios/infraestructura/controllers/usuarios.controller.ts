import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { InstitucionActual } from '../../../../compartido/decoradores/institucion-actual.decorator';
import { Roles } from '../../../../compartido/decoradores/roles.decorator';
import { UsuarioActual } from '../../../../compartido/decoradores/usuario-actual.decorator';
import { InstitucionGuard } from '../../../../compartido/guards/institucion.guard';
import { JwtAuthGuard } from '../../../../compartido/guards/jwt-auth.guard';
import { RolesGuard } from '../../../../compartido/guards/roles.guard';
import { RolUsuario } from '../../../../compartido/tipos/rol.enum';
import { UsuarioAutenticado } from '../../../../compartido/tipos/usuario-autenticado.interface';
import { UsuariosService } from '../../aplicacion/usuarios.service';
import { ActualizarUsuarioDto } from '../dto/actualizar-usuario.dto';
import { CambiarEstadoUsuarioDto } from '../dto/cambiar-estado-usuario.dto';
import { CrearEstudianteDto } from '../dto/crear-estudiante.dto';
import { CrearProfesorDto } from '../dto/crear-profesor.dto';
import { RestablecerClaveDto } from '../dto/restablecer-clave.dto';

/**
 * Todos los endpoints operan implícitamente sobre la institución del
 * coordinador autenticado (@InstitucionActual()); nunca se recibe
 * institucionId desde el cliente.
 */
@Controller('usuarios')
@UseGuards(JwtAuthGuard, RolesGuard, InstitucionGuard)
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Post('profesores')
  @Roles(RolUsuario.COORDINADOR)
  crearProfesor(@InstitucionActual() institucionId: string, @Body() dto: CrearProfesorDto) {
    return this.usuariosService.crearProfesor(institucionId, dto);
  }

  @Get('profesores')
  @Roles(RolUsuario.COORDINADOR)
  listarProfesores(@InstitucionActual() institucionId: string) {
    return this.usuariosService.listarProfesores(institucionId);
  }

  @Post('estudiantes')
  @Roles(RolUsuario.COORDINADOR)
  crearEstudiante(@InstitucionActual() institucionId: string, @Body() dto: CrearEstudianteDto) {
    return this.usuariosService.crearEstudiante(institucionId, dto);
  }

  @Get('estudiantes')
  @Roles(RolUsuario.COORDINADOR, RolUsuario.PROFESOR)
  listarEstudiantes(@InstitucionActual() institucionId: string, @UsuarioActual() usuario: UsuarioAutenticado) {
    const profesorId = usuario.rol === RolUsuario.PROFESOR ? usuario.id : undefined;
    return this.usuariosService.listarEstudiantes(institucionId, profesorId);
  }

  @Patch(':id')
  @Roles(RolUsuario.COORDINADOR)
  actualizar(
    @InstitucionActual() institucionId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ActualizarUsuarioDto,
  ) {
    return this.usuariosService.actualizar(institucionId, id, dto);
  }

  @Patch(':id/activo')
  @Roles(RolUsuario.COORDINADOR)
  cambiarEstado(
    @InstitucionActual() institucionId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CambiarEstadoUsuarioDto,
  ) {
    return this.usuariosService.cambiarEstado(institucionId, id, dto.activo);
  }

  @Patch(':id/clave')
  @Roles(RolUsuario.COORDINADOR)
  @HttpCode(HttpStatus.NO_CONTENT)
  async restablecerClave(
    @InstitucionActual() institucionId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RestablecerClaveDto,
  ): Promise<void> {
    await this.usuariosService.restablecerClave(institucionId, id, dto.claveNueva);
  }
}
