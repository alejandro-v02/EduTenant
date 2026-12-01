import { IsEmail, IsString, MinLength } from 'class-validator';
import { NormalizarEmail } from '../../../../compartido/decoradores/normalizar-email.decorator';

export class CrearEstudianteDto {
  @IsString()
  @MinLength(2)
  nombre: string;

  @NormalizarEmail()
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  clave: string;
}
