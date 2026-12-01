import { IsEmail, IsString } from 'class-validator';
import { NormalizarEmail } from '../../../../compartido/decoradores/normalizar-email.decorator';

export class LoginDto {
  @NormalizarEmail()
  @IsEmail()
  email: string;

  @IsString()
  clave: string;
}
