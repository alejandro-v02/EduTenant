import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { InstitucionOrmEntity } from '../../../instituciones/infraestructura/persistencia/institucion.orm-entity';
import { InstitucionesRepositorioTypeOrm } from '../../../instituciones/infraestructura/persistencia/instituciones.repositorio.typeorm';
import { UsuarioOrmEntity } from '../../../usuarios/infraestructura/persistencia/usuario.orm-entity';
import { UsuariosRepositorioTypeOrm } from '../../../usuarios/infraestructura/persistencia/usuarios.repositorio.typeorm';
import { RepositoriosDeAlta, TransaccionDeAlta } from '../../dominio/alta-institucion.transaccion';

@Injectable()
export class TransaccionDeAltaTypeOrm implements TransaccionDeAlta {
  constructor(private readonly origenDeDatos: DataSource) {}

  ejecutar<T>(trabajo: (repositorios: RepositoriosDeAlta) => Promise<T>): Promise<T> {
    // Los repositorios se crean sobre el gestor de la transacción: si el trabajo lanza, todo se revierte.
    return this.origenDeDatos.transaction((gestor) =>
      trabajo({
        instituciones: new InstitucionesRepositorioTypeOrm(gestor.getRepository(InstitucionOrmEntity)),
        usuarios: new UsuariosRepositorioTypeOrm(gestor.getRepository(UsuarioOrmEntity)),
      }),
    );
  }
}
