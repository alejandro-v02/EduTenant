import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { RolUsuario } from '../../../compartido/tipos/rol.enum';
import { UsuarioAutenticado } from '../../../compartido/tipos/usuario-autenticado.interface';
import { UsuarioRepositorio } from '../../usuarios/dominio/usuario.repositorio';
import { Curso } from '../dominio/curso.entity';
import { CursoRepositorio } from '../dominio/curso.repositorio';

interface DatosCurso {
  nombre: string;
  descripcion?: string | null;
  profesorId?: string | null;
}

@Injectable()
export class CursosService {
  constructor(
    private readonly cursoRepositorio: CursoRepositorio,
    private readonly usuarioRepositorio: UsuarioRepositorio,
  ) {}

  async crear(institucionId: string, datos: DatosCurso): Promise<Curso> {
    if (datos.profesorId) {
      await this.validarProfesorDeInstitucion(institucionId, datos.profesorId);
    }

    return this.cursoRepositorio.crear({
      institucionId,
      nombre: datos.nombre,
      descripcion: this.normalizarDescripcion(datos.descripcion),
      profesorId: datos.profesorId ?? null,
    });
  }

  /** El coordinador ve todos los cursos; profesor y estudiante, sólo los suyos. */
  listar(institucionId: string, solicitante: UsuarioAutenticado): Promise<Curso[]> {
    if (solicitante.rol === RolUsuario.PROFESOR) {
      return this.cursoRepositorio.listarPorProfesor(institucionId, solicitante.id);
    }
    if (solicitante.rol === RolUsuario.ESTUDIANTE) {
      return this.cursoRepositorio.listarPorEstudiante(institucionId, solicitante.id);
    }
    return this.cursoRepositorio.listarPorInstitucion(institucionId);
  }

  async obtener(institucionId: string, id: string, solicitante: UsuarioAutenticado): Promise<Curso> {
    const curso = await this.cursoRepositorio.buscarPorIdEnInstitucion(id, institucionId);
    if (!curso) {
      throw new NotFoundException('Curso no encontrado');
    }

    if (solicitante.rol !== RolUsuario.COORDINADOR) {
      const propios = await this.listar(institucionId, solicitante);
      if (!propios.some((propio) => propio.id === curso.id)) {
        throw new ForbiddenException('No tienes permisos sobre este curso');
      }
    }

    return curso;
  }

  async actualizar(institucionId: string, id: string, datos: Partial<DatosCurso>): Promise<Curso> {
    if (datos.profesorId) {
      await this.validarProfesorDeInstitucion(institucionId, datos.profesorId);
    }
    const cambios = { ...datos };
    if (datos.descripcion !== undefined) {
      cambios.descripcion = this.normalizarDescripcion(datos.descripcion);
    }
    return this.cursoRepositorio.actualizar(id, institucionId, cambios);
  }

  eliminar(institucionId: string, id: string): Promise<void> {
    return this.cursoRepositorio.eliminar(id, institucionId);
  }

  /** Una descripción en blanco equivale a no tener descripción. */
  private normalizarDescripcion(descripcion: string | null | undefined): string | null {
    return descripcion?.trim() || null;
  }

  private async validarProfesorDeInstitucion(institucionId: string, profesorId: string): Promise<void> {
    const profesor = await this.usuarioRepositorio.buscarPorIdEnInstitucion(profesorId, institucionId);
    if (!profesor || profesor.rol !== RolUsuario.PROFESOR) {
      throw new ForbiddenException('El profesor indicado no pertenece a esta institución');
    }
  }
}
