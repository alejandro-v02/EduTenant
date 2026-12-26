import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { TransaccionDeAlta } from '../src/modulos/superadministrador/dominio/alta-institucion.transaccion';
import {
  arrancarApp,
  con,
  crearInstitucion,
  datosInstitucion,
  iniciarSesion,
  Institucion,
  SUPERADMIN,
} from './ayudantes';

describe('Integridad de los datos (e2e)', () => {
  let app: INestApplication;
  let institucion: Institucion;
  let bd: DataSource;
  let superToken: string;

  const http = () => request(app.getHttpServer());
  const contar = async (tabla: string, cursoId: string): Promise<number> => {
    const [{ total }] = await bd.query(`SELECT COUNT(*)::int AS total FROM ${tabla} WHERE curso_id = $1`, [cursoId]);
    return total;
  };

  beforeAll(async () => {
    app = await arrancarApp();
    bd = app.get(DataSource);
    superToken = await iniciarSesion(app, SUPERADMIN.email, SUPERADMIN.clave);
    institucion = await crearInstitucion(app, superToken, 1);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('al desactivar la institución corta las sesiones abiertas y bloquea el ingreso', async () => {
    const auth = con(institucion.coordinador.token);
    const activar = (activo: boolean) =>
      bd.query('UPDATE instituciones SET activo = $1 WHERE id = $2', [activo, institucion.id]);
    const entrar = () =>
      http().post('/api/autenticacion/login').send({ email: 'coordinador1@e2e.test', clave: 'Clave12345' });

    await activar(false);
    try {
      await http().get('/api/cursos').set(auth).expect(401);
      const respuesta = await entrar().expect(403);
      expect(respuesta.body.message).toContain('inactiva');
    } finally {
      await activar(true);
    }

    await http().get('/api/cursos').set(auth).expect(200);
    await entrar().expect(200);
  });

  it('cambiar la contraseña invalida los tokens anteriores y entrega uno nuevo', async () => {
    const anterior = institucion.estudiante.token;
    const correo = 'estudiante1@e2e.test';

    const { body } = await http()
      .patch('/api/perfil/clave')
      .set(con(anterior))
      .send({ claveActual: 'Clave12345', claveNueva: 'Nueva123456' })
      .expect(200);

    await http().get('/api/perfil').set(con(anterior)).expect(401);
    await http().get('/api/perfil').set(con(body.tokenAcceso)).expect(200);

    // El restablecimiento por parte del coordinador también cierra la sesión del estudiante.
    await http()
      .patch(`/api/usuarios/${institucion.estudiante.id}/clave`)
      .set(con(institucion.coordinador.token))
      .send({ claveNueva: 'Clave12345' })
      .expect(204);
    await http().get('/api/perfil').set(con(body.tokenAcceso)).expect(401);
    institucion.estudiante.token = await iniciarSesion(app, correo);
  });

  it('el coordinador edita a un estudiante, con las mismas reglas de unicidad', async () => {
    const auth = con(institucion.coordinador.token);
    const ruta = `/api/usuarios/${institucion.estudiante.id}`;

    const { body } = await http().patch(ruta).set(auth).send({ apellido: 'Gómez', telefono: '3111111111' }).expect(200);
    expect(body).toMatchObject({ apellido: 'Gómez', telefono: '3111111111', email: 'estudiante1@e2e.test' });
    expect(body).not.toHaveProperty('passwordHash');

    await http().patch(ruta).set(auth).send({ email: 'Profesor1@E2E.test' }).expect(409);
    await http().patch(ruta).set(auth).send({ nombre: null }).expect(400);
    await http().patch(ruta).set(auth).send({ rol: 'coordinador' }).expect(400);
    await http().patch(ruta).set(con(institucion.profesor.token)).send({ apellido: 'X' }).expect(403);
    await http().patch(`/api/usuarios/${institucion.coordinador.id}`).set(auth).send({ apellido: 'Otro' }).expect(403);
  });

  it('el superadministrador edita y desactiva una institución; sus usuarios quedan sin acceso', async () => {
    const ruta = `/api/superadministrador/instituciones/${institucion.id}`;
    const entrar = () =>
      http().post('/api/autenticacion/login').send({ email: 'coordinador1@e2e.test', clave: 'Clave12345' });

    const editada = await http()
      .patch(ruta)
      .set(con(superToken))
      .send({ plan: 'pro', telefono: '3999999999' })
      .expect(200);
    expect(editada.body).toMatchObject({ plan: 'pro', telefono: '3999999999', slug: 'colegio-1' });
    await http().patch(ruta).set(con(superToken)).send({ slug: 'otro' }).expect(400);
    await http().patch(ruta).set(con(institucion.coordinador.token)).send({ plan: 'gratis' }).expect(403);
    await http().patch(`${ruta}/activo`).set(con(superToken)).send({ activo: 'no' }).expect(400);
    await http()
      .patch(`/api/superadministrador/instituciones/${institucion.id.replace(/.$/, '0')}`)
      .set(con(superToken))
      .send({ plan: 'x2' })
      .expect(404);

    await http().patch(`${ruta}/activo`).set(con(superToken)).send({ activo: false }).expect(200);
    await http().get('/api/cursos').set(con(institucion.coordinador.token)).expect(401);
    await entrar().expect(403);

    await http().patch(`${ruta}/activo`).set(con(superToken)).send({ activo: true }).expect(200);
    await entrar().expect(200);
  });

  it('el profesor del curso borra una nota; nadie más puede', async () => {
    const nueva = await http()
      .post('/api/notas')
      .set(con(institucion.profesor.token))
      .send({
        cursoId: institucion.cursoId,
        estudianteId: institucion.estudiante.id,
        valor: 5,
        descripcion: 'Borrable',
        fecha: '2026-12-01',
      })
      .expect(201);
    const ruta = `/api/notas/${nueva.body.id}`;

    await http().delete(ruta).set(con(institucion.coordinador.token)).expect(403);
    await http().delete(ruta).set(con(institucion.estudiante.token)).expect(403);
    await http().delete(ruta).set(con(institucion.profesor.token)).expect(204);
    await http().delete(ruta).set(con(institucion.profesor.token)).expect(404);

    const { body } = await http()
      .get(`/api/notas/curso/${institucion.cursoId}`)
      .set(con(institucion.profesor.token))
      .expect(200);
    expect(body.map((n: { id: string }) => n.id)).not.toContain(nueva.body.id);
  });

  it('desactivar a un usuario corta su sesión y su ingreso, y reactivarlo los devuelve', async () => {
    const coordinador = con(institucion.coordinador.token);
    const ruta = `/api/usuarios/${institucion.profesor.id}/activo`;
    const entrar = () =>
      http().post('/api/autenticacion/login').send({ email: 'profesor1@e2e.test', clave: 'Clave12345' });

    await http().patch(ruta).set(coordinador).send({ activo: false }).expect(200);
    await http().get('/api/perfil').set(con(institucion.profesor.token)).expect(401);
    await entrar().expect(401);
    await http().patch(ruta).set(coordinador).send({ activo: 'no' }).expect(400);
    // Desactivado, ya no puede reactivarse a sí mismo.
    await http().patch(ruta).set(con(institucion.profesor.token)).send({ activo: true }).expect(401);

    await http().patch(ruta).set(coordinador).send({ activo: true }).expect(200);
    await entrar().expect(200);
    await http().patch(ruta).set(con(institucion.profesor.token)).send({ activo: true }).expect(403);
    await http()
      .patch(`/api/usuarios/${institucion.coordinador.id}/activo`)
      .set(coordinador)
      .send({ activo: false })
      .expect(403);
  });

  it('no deja borrar un curso que ya tiene notas o asistencia', async () => {
    const auth = con(institucion.coordinador.token);

    const respuesta = await http().delete(`/api/cursos/${institucion.cursoId}`).set(auth).expect(409);

    expect(respuesta.body.message).toBe('No se puede eliminar un curso que ya tiene notas o asistencia registradas');
    await http().get(`/api/cursos/${institucion.cursoId}`).set(auth).expect(200);
    expect(await contar('notas', institucion.cursoId)).toBe(1);
    expect(await contar('matriculas', institucion.cursoId)).toBe(1);
  });

  it('al borrar un curso sin registros académicos no deja matrículas ni materiales sueltos', async () => {
    const coordinador = con(institucion.coordinador.token);
    const curso = await http()
      .post('/api/cursos')
      .set(coordinador)
      .send({ nombre: 'Temporal', profesorId: institucion.profesor.id })
      .expect(201);
    const cursoId: string = curso.body.id;
    await http()
      .post('/api/matriculas')
      .set(coordinador)
      .send({ cursoId, estudianteId: institucion.estudiante.id })
      .expect(201);
    await http()
      .post('/api/materiales')
      .set(con(institucion.profesor.token))
      .send({ cursoId, titulo: 'Guía', archivoUrl: 'https://ejemplo.test/g.pdf' })
      .expect(201);

    await http().delete(`/api/cursos/${cursoId}`).set(coordinador).expect(200);

    expect(await contar('matriculas', cursoId)).toBe(0);
    expect(await contar('materiales', cursoId)).toBe(0);
  });

  const totalInstituciones = async (): Promise<number> => {
    const [{ total }] = await bd.query('SELECT COUNT(*)::int AS total FROM instituciones');
    return total;
  };

  it('si algo falla a mitad del alta, la institución no llega a guardarse', async () => {
    const antes = await totalInstituciones();

    const alta = app.get(TransaccionDeAlta, { strict: false }).ejecutar(async ({ instituciones }) => {
      await instituciones.crear({
        nombre: 'A medias',
        slug: 'a-medias',
        plan: 'basico',
        direccion: 'Calle 1',
        telefono: '3000000000',
        email: 'medias@e2e.test',
        departamento: 'Antioquia',
        municipio: 'Medellín',
        descripcion: null,
      });
      throw new Error('fallo al crear el coordinador');
    });

    await expect(alta).rejects.toThrow('fallo al crear el coordinador');
    expect(await totalInstituciones()).toBe(antes);
  });

  it('dos altas simultáneas con el mismo coordinador dejan una sola institución', async () => {
    const antes = await totalInstituciones();
    const alta = (slug: string) =>
      http()
        .post('/api/superadministrador/instituciones')
        .set(con(superToken))
        .send({ ...datosInstitucion(7), slug });

    const respuestas = await Promise.all([alta('gemela-a'), alta('gemela-b')]);

    expect(respuestas.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await totalInstituciones()).toBe(antes + 1);
  });

  it('la base de datos rechaza una matrícula que apunte a un curso inexistente', async () => {
    const insercion = bd.query('INSERT INTO matriculas (institucion_id, curso_id, estudiante_id) VALUES ($1, $2, $3)', [
      institucion.id,
      '00000000-0000-4000-8000-000000000000',
      institucion.estudiante.id,
    ]);

    await expect(insercion).rejects.toThrow(/foreign key/);
  });
});
