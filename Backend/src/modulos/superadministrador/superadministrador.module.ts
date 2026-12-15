import { Module } from '@nestjs/common';
import { CursosModule } from '../cursos/cursos.module';
import { InstitucionesModule } from '../instituciones/instituciones.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { SuperadministradorService } from './aplicacion/superadministrador.service';
import { TransaccionDeAlta } from './dominio/alta-institucion.transaccion';
import { TransaccionDeAltaTypeOrm } from './infraestructura/persistencia/alta-institucion.transaccion.typeorm';
import { SuperadministradorController } from './infraestructura/controllers/superadministrador.controller';

@Module({
  imports: [InstitucionesModule, UsuariosModule, CursosModule],
  controllers: [SuperadministradorController],
  providers: [SuperadministradorService, { provide: TransaccionDeAlta, useClass: TransaccionDeAltaTypeOrm }],
})
export class SuperadministradorModule {}
