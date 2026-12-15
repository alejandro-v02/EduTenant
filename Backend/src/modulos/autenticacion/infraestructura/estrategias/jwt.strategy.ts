import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { JwtPayload } from '../../../../compartido/tipos/jwt-payload.interface';
import { UsuarioAutenticado } from '../../../../compartido/tipos/usuario-autenticado.interface';
import { InstitucionRepositorio } from '../../../instituciones/dominio/institucion.repositorio';
import { UsuarioRepositorio } from '../../../usuarios/dominio/usuario.repositorio';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly usuarioRepositorio: UsuarioRepositorio,
    private readonly institucionRepositorio: InstitucionRepositorio,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>('jwt.secreto'),
    });
  }

  // Se re-consulta el usuario en cada request (en vez de confiar ciegamente
  // en el payload) para que un cambio de rol/institución o una baja de
  // cuenta surtan efecto sin esperar a que expire el token.
  async validate(payload: JwtPayload): Promise<UsuarioAutenticado> {
    const usuario = await this.usuarioRepositorio.buscarPorId(payload.sub);

    if (!usuario || !usuario.activo) {
      throw new UnauthorizedException('El usuario no existe o está inactivo');
    }

    // Los tokens anteriores al versionado no traen versión y equivalen a la inicial.
    if ((payload.version ?? 0) !== usuario.versionSesion) {
      throw new UnauthorizedException('La sesión ya no es válida. Vuelve a iniciar sesión.');
    }

    // Las sesiones abiertas también se cortan al desactivar la institución.
    if (usuario.institucionId) {
      const institucion = await this.institucionRepositorio.buscarPorId(usuario.institucionId);
      if (!institucion?.activo) {
        throw new UnauthorizedException('La institución está inactiva');
      }
    }

    return {
      id: usuario.id,
      institucionId: usuario.institucionId,
      rol: usuario.rol,
    };
  }
}
