import { IsOptional, IsString, MinLength } from 'class-validator';
import { ActualizarInstitucionDto } from '../../../instituciones/infraestructura/dto/actualizar-institucion.dto';

/** Lo que edita el coordinador de su institución, más el plan, que sólo cambia el superadministrador. */
export class ActualizarInstitucionAdminDto extends ActualizarInstitucionDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  plan?: string;
}
