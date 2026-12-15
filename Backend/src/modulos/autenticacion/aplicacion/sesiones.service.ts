import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import { InstitucionRepositorio } from '../../instituciones/dominio/institucion.repositorio';
import { Usuario } from '../../usuarios/dominio/usuario.entity';
import { UsuarioRepositorio } from '../../usuarios/dominio/usuario.repositorio';
import { SesionRepositorio } from '../dominio/sesion.repositorio';

const UN_DIA_MS = 24 * 60 * 60 * 1000;
/** Margen para dos renovaciones casi simultáneas (por ejemplo, dos pestañas que se abren a la vez). */
export const GRACIA_REEMPLAZO_MS = 10 * 1000;
const SESION_INVALIDA = 'La sesión no es válida o ha expirado';

export interface SesionAbierta {
  token: string;
  expiraEn: Date;
}

@Injectable()
export class SesionesService {
  constructor(
    private readonly sesiones: SesionRepositorio,
    private readonly usuarios: UsuarioRepositorio,
    private readonly instituciones: InstitucionRepositorio,
    private readonly configService: ConfigService,
  ) {}

  /** Abre una sesión renovable y devuelve su token; en la base de datos sólo queda el hash. */
  async abrir(usuarioId: string): Promise<SesionAbierta> {
    const usuario = await this.usuarios.buscarPorId(usuarioId);
    if (!usuario) {
      throw new UnauthorizedException(SESION_INVALIDA);
    }
    return this.crear(usuario);
  }

  /**
   * Cambia un token de sesión por otro nuevo (rotación). Si alguien presenta un token que ya fue
   * reemplazado, se asume que fue copiado y se cierran todas las sesiones de ese usuario.
   */
  async renovar(token: string | null): Promise<{ usuario: Usuario; sesion: SesionAbierta }> {
    const ahora = new Date();
    const actual = token ? await this.sesiones.buscarPorHash(this.hash(token)) : null;
    if (!actual || actual.revocadaEn || actual.expiraEn <= ahora) {
      throw new UnauthorizedException(SESION_INVALIDA);
    }

    if (actual.reemplazadaEn && ahora.getTime() - actual.reemplazadaEn.getTime() > GRACIA_REEMPLAZO_MS) {
      await this.sesiones.revocarTodas(actual.usuarioId, ahora);
      throw new UnauthorizedException(SESION_INVALIDA);
    }

    const usuario = await this.usuarios.buscarPorId(actual.usuarioId);
    if (!usuario || !usuario.activo || usuario.versionSesion !== actual.version) {
      throw new UnauthorizedException(SESION_INVALIDA);
    }
    if (usuario.institucionId && !(await this.instituciones.buscarPorId(usuario.institucionId))?.activo) {
      throw new UnauthorizedException(SESION_INVALIDA);
    }

    await this.sesiones.marcarReemplazada(actual.id, ahora);
    return { usuario, sesion: await this.crear(usuario) };
  }

  async cerrar(token: string | null): Promise<void> {
    const actual = token ? await this.sesiones.buscarPorHash(this.hash(token)) : null;
    if (actual) {
      await this.sesiones.revocar(actual.id, new Date());
    }
  }

  private async crear(usuario: Usuario): Promise<SesionAbierta> {
    const ahora = new Date();
    const token = crypto.randomBytes(48).toString('base64url');
    const expiraEn = new Date(ahora.getTime() + this.configService.getOrThrow<number>('sesion.dias') * UN_DIA_MS);

    await this.sesiones.eliminarVencidas(usuario.id, ahora);
    await this.sesiones.crear({
      usuarioId: usuario.id,
      version: usuario.versionSesion,
      tokenHash: this.hash(token),
      expiraEn,
    });
    return { token, expiraEn };
  }

  private hash(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }
}
