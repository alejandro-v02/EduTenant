import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { arrancarApp, con, crearInstitucion, iniciarSesion, Institucion, SUPERADMIN } from './ayudantes';

describe('Integridad de los datos (e2e)', () => {
  let app: INestApplication;
  let institucion: Institucion;
  let bd: DataSource;

  const http = () => request(app.getHttpServer());
  const contar = async (tabla: string, cursoId: string): Promise<number> => {
    const [{ total }] = await bd.query(`SELECT COUNT(*)::int AS total FROM ${tabla} WHERE curso_id = $1`, [cursoId]);
    return total;
  };

  beforeAll(async () => {
    app = await arrancarApp();
    bd = app.get(DataSource);
    const superToken = await iniciarSesion(app, SUPERADMIN.email, SUPERADMIN.clave);
    institucion = await crearInstitucion(app, superToken, 1);
  });

  afterAll(async () => {
    await app?.close();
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

  it('la base de datos rechaza una matrícula que apunte a un curso inexistente', async () => {
    const insercion = bd.query('INSERT INTO matriculas (institucion_id, curso_id, estudiante_id) VALUES ($1, $2, $3)', [
      institucion.id,
      '00000000-0000-4000-8000-000000000000',
      institucion.estudiante.id,
    ]);

    await expect(insercion).rejects.toThrow(/foreign key/);
  });
});
