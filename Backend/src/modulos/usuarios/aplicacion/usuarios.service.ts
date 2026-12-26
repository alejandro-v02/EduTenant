import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { RolUsuario } from '../../../compartido/tipos/rol.enum';
import { aUsuarioParaDocente, aUsuarioPublico, Usuario, UsuarioPublico } from '../dominio/usuario.entity';
import { DatosActualizarPerfil, UsuarioRepositorio } from '../dominio/usuario.repositorio';

interface DatosNuevoUsuarioInstitucion {
  nombre: string;
  email: string;
  clave: string;
}

type DatosEdicionUsuario = Omit<DatosActualizarPerfil, 'fechaNacimiento'> & { fechaNacimiento?: string | null };

/** Casos de uso del coordinador para gestionar profesores y estudiantes de SU institución. */
@Injectable()
export class UsuariosService {
  constructor(private readonly usuarioRepositorio: UsuarioRepositorio) {}

  crearProfesor(institucionId: string, datos: DatosNuevoUsuarioInstitucion): Promise<UsuarioPublico> {
    return this.crearUsuarioEnInstitucion(institucionId, datos, RolUsuario.PROFESOR);
  }

  crearEstudiante(institucionId: string, datos: DatosNuevoUsuarioInstitucion): Promise<UsuarioPublico> {
    return this.crearUsuarioEnInstitucion(institucionId, datos, RolUsuario.ESTUDIANTE);
  }

  async listarProfesores(institucionId: string): Promise<UsuarioPublico[]> {
    const profesores = await this.usuarioRepositorio.listarPorInstitucionYRol(institucionId, RolUsuario.PROFESOR);
    return profesores.map(aUsuarioPublico);
  }

  /** Con `profesorId`, devuelve sólo sus estudiantes y sin datos personales. */
  async listarEstudiantes(institucionId: string, profesorId?: string): Promise<UsuarioPublico[]> {
    if (profesorId) {
      const propios = await this.usuarioRepositorio.listarEstudiantesDeProfesor(institucionId, profesorId);
      return propios.map(aUsuarioParaDocente);
    }
    const estudiantes = await this.usuarioRepositorio.listarPorInstitucionYRol(institucionId, RolUsuario.ESTUDIANTE);
    return estudiantes.map(aUsuarioPublico);
  }

  /** El coordinador corrige los datos de un profesor o estudiante de su institución. */
  async actualizar(institucionId: string, usuarioId: string, datos: DatosEdicionUsuario): Promise<UsuarioPublico> {
    const usuario = await this.buscarGestionable(institucionId, usuarioId, 'editar');

    // Omitir un campo lo conserva; el nombre y el correo no pueden quedar vacíos.
    if (datos.nombre === null || datos.email === null) {
      throw new BadRequestException('El nombre y el email no pueden quedar vacíos');
    }
    if (datos.email !== undefined && datos.email !== usuario.email) {
      const otro = await this.usuarioRepositorio.buscarPorEmail(datos.email);
      if (otro && otro.id !== usuario.id) {
        throw new ConflictException('Ya existe un usuario registrado con ese email');
      }
    }

    const { fechaNacimiento, ...resto } = datos;
    const actualizado = await this.usuarioRepositorio.actualizarPerfil(usuario.id, {
      ...resto,
      ...(fechaNacimiento !== undefined && {
        fechaNacimiento: fechaNacimiento ? new Date(fechaNacimiento) : null,
      }),
    });
    return aUsuarioPublico(actualizado);
  }

  /**
   * Desactivar impide iniciar sesión y corta las sesiones abiertas en la siguiente petición
   * (la estrategia JWT y la renovación comprueban `activo`); los datos se conservan.
   */
  async cambiarEstado(institucionId: string, usuarioId: string, activo: boolean): Promise<UsuarioPublico> {
    const usuario = await this.buscarGestionable(institucionId, usuarioId, activo ? 'activar' : 'desactivar');
    return aUsuarioPublico(await this.usuarioRepositorio.actualizarActivo(usuario.id, activo));
  }

  /** El coordinador sólo puede restablecer la clave de profesores/estudiantes de su propia institución. */
  async restablecerClave(institucionId: string, usuarioId: string, claveNueva: string): Promise<void> {
    const usuario = await this.buscarGestionable(institucionId, usuarioId, 'restablecer la clave');

    const passwordHash = await bcrypt.hash(claveNueva, 10);
    await this.usuarioRepositorio.actualizarPasswordHash(usuario.id, passwordHash);
  }

  /** Busca en la institución a un usuario que el coordinador puede gestionar. */
  private async buscarGestionable(institucionId: string, usuarioId: string, accion: string): Promise<Usuario> {
    const usuario = await this.usuarioRepositorio.buscarPorIdEnInstitucion(usuarioId, institucionId);
    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado en esta institución');
    }
    if (usuario.rol !== RolUsuario.PROFESOR && usuario.rol !== RolUsuario.ESTUDIANTE) {
      throw new ForbiddenException(`Sólo se puede ${accion} a profesores o estudiantes`);
    }
    return usuario;
  }

  private async crearUsuarioEnInstitucion(
    institucionId: string,
    datos: DatosNuevoUsuarioInstitucion,
    rol: RolUsuario,
  ): Promise<UsuarioPublico> {
    const existente = await this.usuarioRepositorio.buscarPorEmail(datos.email);
    if (existente) {
      throw new ConflictException('Ya existe un usuario registrado con ese email');
    }

    const passwordHash = await bcrypt.hash(datos.clave, 10);

    const creado = await this.usuarioRepositorio.crear({
      institucionId,
      nombre: datos.nombre,
      email: datos.email,
      passwordHash,
      rol,
    });

    return aUsuarioPublico(creado);
  }
}
