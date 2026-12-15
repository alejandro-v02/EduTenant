import { Body, Controller, Get, INestApplication, Post } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { IsString } from 'class-validator';
import request from 'supertest';
import { configurarApp } from './configurar-app';

const FRONTEND = 'http://localhost:5173';
const OTRO_AUTORIZADO = 'https://skolar.ejemplo.com';
const INTRUSO = 'https://sitio-malicioso.example';

class MensajeDto {
  @IsString()
  texto: string;
}

@Controller('prueba')
class PruebaController {
  @Get()
  leer() {
    return { ok: true };
  }

  @Post()
  escribir(@Body() dto: MensajeDto) {
    return dto;
  }
}

describe('configurarApp', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          ignoreEnvFile: true,
          load: [() => ({ cors: { origenes: [FRONTEND, OTRO_AUTORIZADO] } })],
        }),
      ],
      controllers: [PruebaController],
    }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('publica la API bajo el prefijo /api', async () => {
    await http().get('/api/prueba').expect(200, { ok: true });
    await http().get('/prueba').expect(404);
  });

  describe('cabeceras de seguridad', () => {
    it('envía las cabeceras de protección estándar', async () => {
      const { headers } = await http().get('/api/prueba').expect(200);

      expect(headers['x-content-type-options']).toBe('nosniff');
      expect(headers['x-frame-options']).toBe('SAMEORIGIN');
      expect(headers['strict-transport-security']).toMatch(/max-age=\d+/);
      expect(headers['referrer-policy']).toBe('no-referrer');
      expect(headers['content-security-policy']).toContain("default-src 'self'");
      expect(headers['cross-origin-opener-policy']).toBe('same-origin');
    });

    it('no revela el framework del servidor', async () => {
      const { headers } = await http().get('/api/prueba');

      expect(headers['x-powered-by']).toBeUndefined();
    });

    it('prohíbe guardar las respuestas en caché', async () => {
      const { headers } = await http().get('/api/prueba');

      expect(headers['cache-control']).toBe('no-store');
    });

    it('también las aplica a las respuestas de error', async () => {
      const noEncontrada = await http().get('/api/no-existe').expect(404);
      const invalida = await http().post('/api/prueba').send({ texto: 42 }).expect(400);

      for (const { headers } of [noEncontrada, invalida]) {
        expect(headers['x-content-type-options']).toBe('nosniff');
        expect(headers['cache-control']).toBe('no-store');
        expect(headers['x-powered-by']).toBeUndefined();
      }
    });

    it('las mantiene junto con CORS en la consulta previa del navegador', async () => {
      const { headers } = await http()
        .options('/api/prueba')
        .set('Origin', FRONTEND)
        .set('Access-Control-Request-Method', 'GET');

      expect(headers['x-content-type-options']).toBe('nosniff');
      expect(headers['access-control-allow-origin']).toBe(FRONTEND);
    });
  });

  describe('CORS', () => {
    it.each([FRONTEND, OTRO_AUTORIZADO])('autoriza al origen configurado %s', async (origen) => {
      const respuesta = await http().get('/api/prueba').set('Origin', origen).expect(200);

      expect(respuesta.headers['access-control-allow-origin']).toBe(origen);
      expect(respuesta.headers.vary).toContain('Origin');
    });

    it('no autoriza a un origen desconocido', async () => {
      const respuesta = await http().get('/api/prueba').set('Origin', INTRUSO);

      expect(respuesta.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('admite credenciales para el origen autorizado, sin usar nunca un comodín', async () => {
      const permitido = await http().get('/api/prueba').set('Origin', FRONTEND);
      const intruso = await http().get('/api/prueba').set('Origin', INTRUSO);

      expect(permitido.headers['access-control-allow-credentials']).toBe('true');
      expect(permitido.headers['access-control-allow-origin']).toBe(FRONTEND);
      // Sin Allow-Origin el navegador descarta la respuesta, lleve o no la cabecera de credenciales.
      expect(intruso.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('atiende normalmente las peticiones sin origen (herramientas y servidores)', async () => {
      const respuesta = await http().get('/api/prueba').expect(200);

      expect(respuesta.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('responde la consulta previa del navegador sólo al origen autorizado', async () => {
      const respuesta = await http()
        .options('/api/prueba')
        .set('Origin', FRONTEND)
        .set('Access-Control-Request-Method', 'PATCH')
        .set('Access-Control-Request-Headers', 'authorization,content-type')
        .expect(204);

      expect(respuesta.headers['access-control-allow-origin']).toBe(FRONTEND);
      expect(respuesta.headers['access-control-allow-methods']).toBe('GET,POST,PATCH,DELETE');
      expect(respuesta.headers['access-control-allow-headers']).toBe('Content-Type,Authorization');
      expect(respuesta.headers['access-control-max-age']).toBe('600');
    });

    it('no concede la consulta previa a un origen desconocido', async () => {
      // Sin Access-Control-Allow-Origin el navegador bloquea la petición real.
      const respuesta = await http()
        .options('/api/prueba')
        .set('Origin', INTRUSO)
        .set('Access-Control-Request-Method', 'DELETE');

      expect(respuesta.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('validación de datos', () => {
    it('acepta un cuerpo válido', async () => {
      await http().post('/api/prueba').send({ texto: 'hola' }).expect(201, { texto: 'hola' });
    });

    it('rechaza los campos que el DTO no declara, como institucionId', async () => {
      const respuesta = await http().post('/api/prueba').send({ texto: 'hola', institucionId: 'otra' }).expect(400);

      expect(JSON.stringify(respuesta.body.message)).toContain('institucionId');
    });

    it('rechaza un cuerpo con tipos incorrectos', async () => {
      await http().post('/api/prueba').send({ texto: 42 }).expect(400);
    });
  });
});
