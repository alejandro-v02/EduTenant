import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import { NormalizarEmail } from '../../../../compartido/decoradores/normalizar-email.decorator';

export class ActualizarInstitucionDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  nombre?: string;

  @IsOptional()
  @IsString()
  @MinLength(5)
  direccion?: string;

  @IsOptional()
  @IsString()
  @MinLength(7)
  telefono?: string;

  @NormalizarEmail()
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  departamento?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  municipio?: string;

  @IsOptional()
  @IsString()
  descripcion?: string;
}
