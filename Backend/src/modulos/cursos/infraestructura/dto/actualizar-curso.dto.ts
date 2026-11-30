import { IsOptional, IsString, IsUUID, MinLength } from 'class-validator';

export class ActualizarCursoDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  nombre?: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  /** `null` quita el profesor asignado; si se omite, se conserva. */
  @IsOptional()
  @IsUUID()
  profesorId?: string | null;
}
