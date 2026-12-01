import { RolUsuario } from '../compartido/tipos/rol.enum';
import { TipoDocumento } from '../compartido/tipos/tipo-documento.enum';
import { Usuario } from '../modulos/usuarios/dominio/usuario.entity';

/** Datos que un profesor o estudiante debe tener para que su perfil esté completo. */
export const DATOS_PERFIL_COMPLETO = {
  apellido: 'Gómez',
  tipoDocumento: TipoDocumento.CEDULA_CIUDADANIA,
  numeroDocumento: '1000000001',
  telefono: '3000000000',
  direccion: 'Calle 1 # 2-3',
  departamento: 'Antioquia',
  municipio: 'Medellín',
};

/** Usuario de ejemplo (estudiante activo); cada prueba cambia sólo lo que le importa. */
export function crearUsuario(cambios: Partial<Usuario> = {}): Usuario {
  const usuario = new Usuario(
    'usuario-1',
    'institucion-1',
    'Ana',
    null,
    'ana@prueba.test',
    'hash-de-prueba',
    RolUsuario.ESTUDIANTE,
  );
  return Object.assign(usuario, cambios);
}
