import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Raw, Repository } from 'typeorm';
import { RolUsuario } from '../../../../compartido/tipos/rol.enum';
import { normalizarEmail } from '../../../../compartido/utilidades/email';
import { CursoOrmEntity } from '../../../cursos/infraestructura/persistencia/curso.orm-entity';
import { MatriculaOrmEntity } from '../../../matriculas/infraestructura/persistencia/matricula.orm-entity';
import { Usuario } from '../../dominio/usuario.entity';
import { DatosActualizarPerfil, DatosCrearUsuario, UsuarioRepositorio } from '../../dominio/usuario.repositorio';
import { UsuarioOrmEntity } from './usuario.orm-entity';

const VIOLACION_UNICIDAD = '23505';

@Injectable()
export class UsuariosRepositorioTypeOrm implements UsuarioRepositorio {
  constructor(
    @InjectRepository(UsuarioOrmEntity)
    private readonly repositorio: Repository<UsuarioOrmEntity>,
  ) {}

  async crear(datos: DatosCrearUsuario): Promise<Usuario> {
    const entidad = this.repositorio.create({
      ...datos,
      email: normalizarEmail(datos.email),
      fechaNacimiento: this.aFechaOrm(datos.fechaNacimiento),
    });
    return this.guardar(entidad);
  }

  async buscarPorEmail(email: string): Promise<Usuario | null> {
    // La comparación ignora mayúsculas también para las cuentas guardadas antes de normalizar.
    const encontrada = await this.repositorio.findOne({
      where: { email: Raw((columna) => `LOWER(${columna}) = :email`, { email: normalizarEmail(email) }) },
    });
    return encontrada ? this.aDominio(encontrada) : null;
  }

  async buscarPorId(id: string): Promise<Usuario | null> {
    const encontrada = await this.repositorio.findOne({ where: { id } });
    return encontrada ? this.aDominio(encontrada) : null;
  }

  async buscarPorNumeroDocumento(numeroDocumento: string): Promise<Usuario | null> {
    const encontrada = await this.repositorio.findOne({ where: { numeroDocumento } });
    return encontrada ? this.aDominio(encontrada) : null;
  }

  async buscarPorIdEnInstitucion(id: string, institucionId: string): Promise<Usuario | null> {
    const encontrada = await this.repositorio.findOne({ where: { id, institucionId } });
    return encontrada ? this.aDominio(encontrada) : null;
  }

  async listarPorInstitucionYRol(institucionId: string, rol: RolUsuario): Promise<Usuario[]> {
    const encontradas = await this.repositorio.find({ where: { institucionId, rol } });
    return encontradas.map((entidad) => this.aDominio(entidad));
  }

  async listarEstudiantesDeProfesor(institucionId: string, profesorId: string): Promise<Usuario[]> {
    const encontradas = await this.repositorio
      .createQueryBuilder('usuario')
      .where('usuario.institucionId = :institucionId AND usuario.rol = :rol', {
        institucionId,
        rol: RolUsuario.ESTUDIANTE,
      })
      .andWhere((consulta) => {
        const matriculados = consulta
          .subQuery()
          .select('matricula.estudianteId')
          .from(MatriculaOrmEntity, 'matricula')
          .innerJoin(CursoOrmEntity, 'curso', 'curso.id = matricula.cursoId')
          .where('matricula.institucionId = :institucionId')
          .andWhere('curso.institucionId = :institucionId')
          .andWhere('curso.profesorId = :profesorId')
          .getQuery();
        return `usuario.id IN ${matriculados}`;
      })
      .setParameter('profesorId', profesorId)
      .getMany();
    return encontradas.map((entidad) => this.aDominio(entidad));
  }

  async actualizarPerfil(id: string, cambios: DatosActualizarPerfil): Promise<Usuario> {
    const entidad = await this.repositorio.findOne({ where: { id } });
    if (!entidad) {
      throw new NotFoundException('Usuario no encontrado');
    }
    Object.assign(entidad, {
      ...cambios,
      email: cambios.email !== undefined ? normalizarEmail(cambios.email) : entidad.email,
      fechaNacimiento:
        cambios.fechaNacimiento !== undefined ? this.aFechaOrm(cambios.fechaNacimiento) : entidad.fechaNacimiento,
    });
    return this.guardar(entidad);
  }

  async actualizarActivo(id: string, activo: boolean): Promise<Usuario> {
    const entidad = await this.repositorio.findOne({ where: { id } });
    if (!entidad) {
      throw new NotFoundException('Usuario no encontrado');
    }
    entidad.activo = activo;
    return this.aDominio(await this.repositorio.save(entidad));
  }

  async actualizarPasswordHash(id: string, passwordHash: string): Promise<void> {
    // La nueva contraseña y el fin de las sesiones anteriores se escriben en la misma sentencia.
    const resultado = await this.repositorio.update(
      { id },
      { passwordHash, versionSesion: () => 'version_sesion + 1' },
    );
    if (resultado.affected === 0) {
      throw new NotFoundException('Usuario no encontrado');
    }
  }

  async guardarTokenRecuperacion(usuarioId: string, tokenHash: string, expira: Date): Promise<void> {
    await this.repositorio.update({ id: usuarioId }, { tokenRecuperacion: tokenHash, tokenRecuperacionExpira: expira });
  }

  async buscarPorTokenRecuperacionValido(tokenHash: string): Promise<Usuario | null> {
    const encontrada = await this.repositorio.findOne({ where: { tokenRecuperacion: tokenHash } });
    if (!encontrada || !encontrada.tokenRecuperacionExpira || encontrada.tokenRecuperacionExpira < new Date()) {
      return null;
    }
    return this.aDominio(encontrada);
  }

  async limpiarTokenRecuperacion(usuarioId: string): Promise<void> {
    await this.repositorio.update({ id: usuarioId }, { tokenRecuperacion: null, tokenRecuperacionExpira: null });
  }

  /** Traduce las violaciones de unicidad de PostgreSQL a un 409 comprensible. */
  private async guardar(entidad: UsuarioOrmEntity): Promise<Usuario> {
    try {
      return this.aDominio(await this.repositorio.save(entidad));
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const { code, detail } = error.driverError as { code?: string; detail?: string };
        if (code === VIOLACION_UNICIDAD) {
          throw new ConflictException(
            detail?.includes('numero_documento')
              ? 'Ya existe un usuario registrado con ese número de documento'
              : 'Ya existe un usuario registrado con esos datos',
          );
        }
      }
      throw error;
    }
  }

  private aFechaOrm(fecha: Date | null | undefined): string | null {
    return fecha ? fecha.toISOString().slice(0, 10) : null;
  }

  private aDominio(entidad: UsuarioOrmEntity): Usuario {
    return new Usuario(
      entidad.id,
      entidad.institucionId,
      entidad.nombre,
      entidad.apellido,
      entidad.email,
      entidad.passwordHash,
      entidad.rol,
      entidad.activo,
      entidad.tipoDocumento,
      entidad.numeroDocumento,
      entidad.telefono,
      entidad.direccion,
      entidad.departamento,
      entidad.municipio,
      entidad.fechaNacimiento ? new Date(entidad.fechaNacimiento) : null,
      entidad.creadoEn,
      entidad.versionSesion,
    );
  }
}
