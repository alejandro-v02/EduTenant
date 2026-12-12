import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { LIMITADOR_LOGIN, LIMITADOR_RECUPERACION } from './limitador.constantes';

/**
 * Contadores de intentos por cliente: frenan la adivinación de contraseñas y el abuso de la
 * recuperación por correo. Los límites salen de la configuración (`limites.*`).
 */
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        const ttl = configService.getOrThrow<number>('limites.ventanaMs');
        return {
          throttlers: [
            { name: LIMITADOR_LOGIN, ttl, limit: configService.getOrThrow<number>('limites.login') },
            { name: LIMITADOR_RECUPERACION, ttl, limit: configService.getOrThrow<number>('limites.recuperacion') },
          ],
        };
      },
    }),
  ],
  exports: [ThrottlerModule],
})
export class LimitadorModule {}
