import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LimitadorModule } from '../../compartido/limitador/limitador.module';
import { CorreoModule } from '../correo/correo.module';
import { InstitucionesModule } from '../instituciones/instituciones.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { AutenticacionService } from './aplicacion/autenticacion.service';
import { EmisorDeTokens } from './aplicacion/emisor-tokens';
import { AutenticacionController } from './infraestructura/controllers/autenticacion.controller';
import { JwtStrategy } from './infraestructura/estrategias/jwt.strategy';
import { SesionesService } from './aplicacion/sesiones.service';
import { SesionRepositorio } from './dominio/sesion.repositorio';
import { CookieDeSesion } from './infraestructura/cookie/cookie-sesion';
import { SesionOrmEntity } from './infraestructura/persistencia/sesion.orm-entity';
import { SesionesRepositorioTypeOrm } from './infraestructura/persistencia/sesiones.repositorio.typeorm';

@Module({
  imports: [
    TypeOrmModule.forFeature([SesionOrmEntity]),
    UsuariosModule,
    InstitucionesModule,
    CorreoModule,
    LimitadorModule,
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('jwt.secreto'),
        signOptions: { expiresIn: configService.get<string>('jwt.expiracion') },
      }),
    }),
  ],
  controllers: [AutenticacionController],
  providers: [
    AutenticacionService,
    EmisorDeTokens,
    JwtStrategy,
    SesionesService,
    CookieDeSesion,
    { provide: SesionRepositorio, useClass: SesionesRepositorioTypeOrm },
  ],
  exports: [EmisorDeTokens, SesionesService, CookieDeSesion],
})
export class AutenticacionModule {}
