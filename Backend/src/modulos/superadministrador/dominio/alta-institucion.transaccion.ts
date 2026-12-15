import { InstitucionRepositorio } from '../../instituciones/dominio/institucion.repositorio';
import { UsuarioRepositorio } from '../../usuarios/dominio/usuario.repositorio';

export interface RepositoriosDeAlta {
  instituciones: InstitucionRepositorio;
  usuarios: UsuarioRepositorio;
}

/**
 * Puerto: ejecuta un trabajo en el que todo lo escrito se confirma junto o no se escribe nada.
 * El trabajo debe usar los repositorios que recibe, no los inyectados.
 */
export abstract class TransaccionDeAlta {
  abstract ejecutar<T>(trabajo: (repositorios: RepositoriosDeAlta) => Promise<T>): Promise<T>;
}
