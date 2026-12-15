import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { JwtPayload } from '../../../compartido/tipos/jwt-payload.interface';
import { Usuario } from '../../usuarios/dominio/usuario.entity';

/** Firma los tokens de acceso. La versión de sesión permite invalidarlos antes de que caduquen. */
@Injectable()
export class EmisorDeTokens {
  constructor(private readonly jwtService: JwtService) {}

  emitir(usuario: Usuario): Promise<string> {
    const payload: JwtPayload = {
      sub: usuario.id,
      institucionId: usuario.institucionId,
      rol: usuario.rol,
      version: usuario.versionSesion,
    };
    return this.jwtService.signAsync(payload);
  }
}
