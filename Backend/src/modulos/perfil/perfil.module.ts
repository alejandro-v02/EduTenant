import { Module } from '@nestjs/common';
import { AutenticacionModule } from '../autenticacion/autenticacion.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { PerfilService } from './aplicacion/perfil.service';
import { PerfilController } from './infraestructura/controllers/perfil.controller';

@Module({
  imports: [UsuariosModule, AutenticacionModule],
  controllers: [PerfilController],
  providers: [PerfilService],
})
export class PerfilModule {}
