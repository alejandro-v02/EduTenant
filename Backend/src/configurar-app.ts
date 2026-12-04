import { INestApplication, ValidationPipe } from '@nestjs/common';

/** Configuración común del servidor: la usan `main.ts` y las pruebas de extremo a extremo. */
export function configurarApp(app: INestApplication): void {
  app.enableCors();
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
