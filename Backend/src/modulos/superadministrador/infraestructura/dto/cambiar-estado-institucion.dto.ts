import { IsBoolean } from 'class-validator';

export class CambiarEstadoInstitucionDto {
  @IsBoolean()
  activo: boolean;
}
