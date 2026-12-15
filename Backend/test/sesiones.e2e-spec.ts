import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { arrancarApp, CLAVE, con, SUPERADMIN } from './ayudantes';

const FRONTEND = 'http://localhost:5173';

describe('Sesiones renovables (e2e)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());

  /** Inicia sesión y devuelve el token de acceso junto con la cookie de renovación. */
  async function entrar(clave = CLAVE) {
    const respuesta = await http()
      .post('/api/autenticacion/login')
      .send({ email: SUPERADMIN.email, clave })
      .expect(200);
    const cabecera = String(respuesta.headers['set-cookie']);
    return { token: respuesta.body.tokenAcceso as string, cabecera, cookie: cabecera.split(';')[0] };
  }
  const renovar = (cookie: string, origen = FRONTEND) =>
    http().post('/api/autenticacion/refrescar').set('Cookie', cookie).set('Origin', origen);

  beforeAll(async () => {
    app = await arrancarApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('el ingreso entrega una cookie que JavaScript no puede leer y limitada a la autenticación', async () => {
    const { cabecera } = await entrar();

    expect(cabecera).toContain('skolar_refresco=');
    expect(cabecera).toContain('HttpOnly');
    expect(cabecera).toContain('SameSite=Lax');
    expect(cabecera).toContain('Path=/api/autenticacion');
  });

  it('con la cookie se obtiene un token nuevo y una cookie nueva, sin contraseña', async () => {
    const { cookie } = await entrar();

    const respuesta = await renovar(cookie).expect(200);

    expect(respuesta.body.usuario.email).toBe(SUPERADMIN.email);
    expect(String(respuesta.headers['set-cookie']).split(';')[0]).not.toBe(cookie);
    await http().get('/api/perfil').set(con(respuesta.body.tokenAcceso)).expect(200);
  });

  it('rechaza la renovación sin cookie o desde un origen no autorizado', async () => {
    const { cookie } = await entrar();

    await http().post('/api/autenticacion/refrescar').expect(401);
    await renovar(cookie, 'https://sitio-malicioso.example').expect(403);
  });

  it('al cerrar sesión la cookie deja de servir', async () => {
    const { cookie } = await entrar();

    const salida = await http()
      .post('/api/autenticacion/cerrar-sesion')
      .set('Cookie', cookie)
      .set('Origin', FRONTEND)
      .expect(204);

    expect(String(salida.headers['set-cookie'])).toContain('skolar_refresco=;');
    await renovar(cookie).expect(401);
  });

  it('cambiar la contraseña invalida las otras sesiones y renueva la propia', async () => {
    const otra = await entrar();
    const propia = await entrar();

    const cambio = await http()
      .patch('/api/perfil/clave')
      .set(con(propia.token))
      .send({ claveActual: CLAVE, claveNueva: 'OtraClave12345' })
      .expect(200);
    const cookieNueva = String(cambio.headers['set-cookie']).split(';')[0];

    await renovar(otra.cookie).expect(401);
    await renovar(propia.cookie).expect(401);
    await renovar(cookieNueva).expect(200);
  });
});
