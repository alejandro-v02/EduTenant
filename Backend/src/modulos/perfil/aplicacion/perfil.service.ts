import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { TipoDocumento } from '../../../compartido/tipos/tipo-documento.enum';
import { EmisorDeTokens } from '../../autenticacion/aplicacion/emisor-tokens';
import { aUsuarioPublico, UsuarioPublico } from '../../usuarios/dominio/usuario.entity';
import { UsuarioRepositorio } from '../../usuarios/dominio/usuario.repositorio';

interface DatosActualizarPerfil {
  nombre?: string;
  apellido?: string;
  tipoDocumento?: TipoDocumento;
  numeroDocumento?: string;
  telefono?: string;
  direccion?: string;
  departamento?: string;
  municipio?: string;
  fechaNacimiento?: string;
}

@Injectable()
export class PerfilService {
  constructor(
    private readonly usuarioRepositorio: UsuarioRepositorio,
    private readonly emisorDeTokens: EmisorDeTokens,
  ) {}

  async obtener(usuarioId: string): Promise<UsuarioPublico> {
    const usuario = await this.usuarioRepositorio.buscarPorId(usuarioId);
    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }
    return aUsuarioPublico(usuario);
  }

  async actualizar(usuarioId: string, cambios: DatosActualizarPerfil): Promise<UsuarioPublico> {
    const actualizado = await this.usuarioRepositorio.actualizarPerfil(usuarioId, {
      ...cambios,
      fechaNacimiento: cambios.fechaNacimiento !== undefined ? new Date(cambios.fechaNacimiento) : undefined,
    });
    return aUsuarioPublico(actualizado);
  }

  /** Cierra las demás sesiones y devuelve un token nuevo para que quien cambió la clave siga dentro. */
  async cambiarClave(usuarioId: string, claveActual: string, claveNueva: string): Promise<{ tokenAcceso: string }> {
    const usuario = await this.usuarioRepositorio.buscarPorId(usuarioId);
    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }

    const claveValida = await bcrypt.compare(claveActual, usuario.passwordHash);
    if (!claveValida) {
      // 400 y no 401: el cliente trata cualquier 401 como sesión expirada y la cierra.
      throw new BadRequestException('La contraseña actual no es correcta');
    }

    const passwordHash = await bcrypt.hash(claveNueva, 10);
    await this.usuarioRepositorio.actualizarPasswordHash(usuarioId, passwordHash);

    const actualizado = await this.usuarioRepositorio.buscarPorId(usuarioId);
    if (!actualizado) {
      throw new NotFoundException('Usuario no encontrado');
    }
    return { tokenAcceso: await this.emisorDeTokens.emitir(actualizado) };
  }
}
