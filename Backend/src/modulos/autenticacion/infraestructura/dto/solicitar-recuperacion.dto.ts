import { IsEmail } from 'class-validator';
import { NormalizarEmail } from '../../../../compartido/decoradores/normalizar-email.decorator';

export class SolicitarRecuperacionDto {
  @NormalizarEmail()
  @IsEmail()
  email: string;
}
