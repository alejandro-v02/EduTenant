import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configurarApp } from './configurar-app';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configurarApp(app);

  const configService = app.get(ConfigService);
  const puerto = configService.get<number>('puerto') ?? 3000;

  await app.listen(puerto);
}

bootstrap();
