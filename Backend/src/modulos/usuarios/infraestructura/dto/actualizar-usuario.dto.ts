import { IsEmail, IsOptional } from 'class-validator';
import { NormalizarEmail } from '../../../../compartido/decoradores/normalizar-email.decorator';
import { ActualizarPerfilDto } from '../../../perfil/infraestructura/dto/actualizar-perfil.dto';

/** Lo mismo que cada quien edita de su perfil, más el correo, que sólo cambia el coordinador. */
export class ActualizarUsuarioDto extends ActualizarPerfilDto {
  @NormalizarEmail()
  @IsOptional()
  @IsEmail()
  email?: string;
}
