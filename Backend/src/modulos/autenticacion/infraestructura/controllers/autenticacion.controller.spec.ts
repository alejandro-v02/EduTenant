import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { LimitadorModule } from '../../../../compartido/limitador/limitador.module';
import { configurarApp } from '../../../../configurar-app';
import { crearDoble } from '../../../../pruebas/dobles';
import { AutenticacionService } from '../../aplicacion/autenticacion.service';
import { SesionesService } from '../../aplicacion/sesiones.service';
import { CookieDeSesion } from '../cookie/cookie-sesion';
import { AutenticacionController } from './autenticacion.controller';

const MENSAJE_LIMITE = 'Demasiados intentos. Espera un momento antes de volver a intentarlo.';
const LIMITE_LOGIN = 3;
const LIMITE_RECUPERACION = 2;
// Ventana amplia: ningún intento debe caducar mientras corre la prueba, por lenta que vaya la máquina.
const VENTANA_MS = 60_000;

describe('AutenticacionController: límite de intentos', () => {
  let app: INestApplication;
  let servicio: jest.Mocked<AutenticacionService>;
  let sesiones: jest.Mocked<SesionesService>;

  const http = () => request(app.getHttpServer());
  const login = () => http().post('/api/autenticacion/login').send({ email: 'ana@prueba.test', clave: 'Clave12345' });
  const olvide = () => http().post('/api/autenticacion/olvide-clave').send({ email: 'ana@prueba.test' });
  const restablecer = () =>
    http().post('/api/autenticacion/restablecer-clave').send({ token: 'abc', claveNueva: 'Nueva12345' });

  async function arrancar(ventanaMs: number): Promise<void> {
    servicio = crearDoble<AutenticacionService>('iniciarSesion', 'solicitarRecuperacion', 'restablecerConToken');
    servicio.iniciarSesion.mockResolvedValue({ tokenAcceso: 'token', usuario: { id: 'usuario-1' } } as never);
    sesiones = crearDoble<SesionesService>('abrir');
    sesiones.abrir.mockResolvedValue({ token: 'refresco', expiraEn: new Date(Date.now() + 60_000) });

    const modulo = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          ignoreEnvFile: true,
          isGlobal: true,
          load: [
            () => ({
              cors: { origenes: ['http://localhost:5173'] },
              sesion: { sameSite: 'lax', soloHttps: false },
              limites: { ventanaMs, login: LIMITE_LOGIN, recuperacion: LIMITE_RECUPERACION },
            }),
          ],
        }),
        LimitadorModule,
      ],
      controllers: [AutenticacionController],
      providers: [
        { provide: AutenticacionService, useValue: servicio },
        { provide: SesionesService, useValue: sesiones },
        CookieDeSesion,
      ],
    }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();
  }

  beforeEach(() => arrancar(VENTANA_MS));

  afterEach(async () => {
    await app.close();
  });

  it('deja iniciar sesión hasta el límite y luego responde 429 sin llegar al servicio', async () => {
    for (let intento = 0; intento < LIMITE_LOGIN; intento++) {
      await login().expect(200);
    }

    const bloqueado = await login().expect(429);

    expect(bloqueado.body.message).toBe(MENSAJE_LIMITE);
    expect(servicio.iniciarSesion).toHaveBeenCalledTimes(LIMITE_LOGIN);
  });

  it('indica cuánto esperar antes de reintentar', async () => {
    for (let intento = 0; intento < LIMITE_LOGIN; intento++) {
      await login();
    }

    const bloqueado = await login().expect(429);

    expect(Number(bloqueado.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('también limita las solicitudes de recuperación de contraseña', async () => {
    for (let intento = 0; intento < LIMITE_RECUPERACION; intento++) {
      await olvide().expect(204);
    }

    await olvide().expect(429);
    expect(servicio.solicitarRecuperacion).toHaveBeenCalledTimes(LIMITE_RECUPERACION);
  });

  it('limita el uso del enlace de restablecimiento, para que no se pueda adivinar el token', async () => {
    for (let intento = 0; intento < LIMITE_RECUPERACION; intento++) {
      await restablecer().expect(204);
    }

    await restablecer().expect(429);
  });

  it('cuenta cada ruta por separado: agotar el login no bloquea la recuperación', async () => {
    for (let intento = 0; intento < LIMITE_LOGIN; intento++) {
      await login();
    }
    await login().expect(429);

    await olvide().expect(204);
  });

  it('aplica a la recuperación su propio límite, no el del login', async () => {
    // Si usara el límite del login (3), la tercera solicitud aún pasaría.
    await olvide().expect(204);
    await olvide().expect(204);

    await olvide().expect(429);
  });

  it('vuelve a permitir intentos cuando termina la ventana de tiempo', async () => {
    const ventanaCorta = 3000;
    await app.close();
    await arrancar(ventanaCorta);
    for (let intento = 0; intento < LIMITE_LOGIN; intento++) {
      await login();
    }
    await login().expect(429);

    await new Promise((resolver) => setTimeout(resolver, ventanaCorta + 500));

    await login().expect(200);
  }, 20_000);

  it('un cuerpo inválido también gasta intentos', async () => {
    for (let intento = 0; intento < LIMITE_LOGIN; intento++) {
      await http().post('/api/autenticacion/login').send({ email: 'no-es-correo' }).expect(400);
    }

    await http().post('/api/autenticacion/login').send({ email: 'no-es-correo' }).expect(429);
  });
});
