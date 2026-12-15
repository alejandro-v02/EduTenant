import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';

/** Configuración común del servidor: la usan `main.ts` y las pruebas de extremo a extremo. */
export function configurarApp(app: INestApplication): void {
  // Cabeceras de seguridad estándar (HSTS, nosniff, anti-iframe, política de referencia...) y sin
  // la cabecera X-Powered-By, que delata el framework.
  app.use(helmet());
  // Las respuestas llevan datos personales y dependen del usuario: ni el navegador ni un
  // intermediario deben guardarlas.
  app.use(
    (_solicitud: unknown, respuesta: { setHeader(nombre: string, valor: string): void }, siguiente: () => void) => {
      respuesta.setHeader('Cache-Control', 'no-store');
      siguiente();
    },
  );

  // Sólo el frontend autorizado puede llamar a la API desde un navegador. Se admiten credenciales
  // porque la renovación de sesión usa una cookie; por eso la lista de orígenes es explícita.
  app.enableCors({
    credentials: true,
    origin: app.get(ConfigService).getOrThrow<string[]>('cors.origenes'),
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  });
  app.setGlobalPrefix('api');

  // whitelist + forbidNonWhitelisted refuerzan la regla de aislamiento: si un
  // cliente intenta enviar "institucionId" en el body/query de un endpoint
  // cuyo DTO no lo declara, la request se rechaza con 400 antes de llegar al
  // controller.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
}
