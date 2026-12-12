import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { UMBRAL_NOTA_BAJA } from '../src/compartido/tipos/umbrales';
import { prepararBaseDeDatos } from './base-de-datos';

const CLAVE = 'Clave12345';
const FECHA = '2026-11-30';
// Una nota baja en cualquier escala: genera notificación para el estudiante.
const NOTA_BAJA = UMBRAL_NOTA_BAJA - 1;
const SUPERADMIN = { email: 'super@e2e.test', clave: CLAVE };

interface Persona {
  id: string;
  token: string;
}

/** Todo lo que se crea para una institución, junto con sus identificadores y sesiones. */
interface Institucion {
  id: string;
  nombre: string;
  coordinador: Persona;
  profesor: Persona;
  estudiante: Persona;
  cursoId: string;
  matriculaId: string;
  materialId: string;
  notaId: string;
}

describe('Aislamiento entre instituciones (e2e)', () => {
  let app: INestApplication;
  let superToken: string;
  let a: Institucion;
  let b: Institucion;

  const http = () => request(app.getHttpServer());
  const con = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function iniciarSesion(email: string, clave = CLAVE): Promise<string> {
    const { body } = await http().post('/api/autenticacion/login').send({ email, clave }).expect(200);
    return body.tokenAcceso;
  }

  async function crearPersona(
    tipo: 'profesores' | 'estudiantes',
    coordinador: string,
    correo: string,
  ): Promise<Persona> {
    const { body } = await http()
      .post(`/api/usuarios/${tipo}`)
      .set(con(coordinador))
      .send({ nombre: correo.split('@')[0], email: correo, clave: CLAVE })
      .expect(201);
    return { id: body.id, token: await iniciarSesion(correo) };
  }

  async function crearInstitucion(n: number): Promise<Institucion> {
    const nombre = `Colegio ${n}`;
    const { body } = await http()
      .post('/api/superadministrador/instituciones')
      .set(con(superToken))
      .send({
        nombreInstitucion: nombre,
        slug: `colegio-${n}`,
        direccionInstitucion: 'Calle 1 # 2-3',
        telefonoInstitucion: '3000000000',
        emailInstitucion: `info${n}@e2e.test`,
        departamentoInstitucion: 'Antioquia',
        municipioInstitucion: 'Medellín',
        nombreCoordinador: 'Cora',
        apellidoCoordinador: 'Prueba',
        tipoDocumentoCoordinador: 'cedula_ciudadania',
        numeroDocumentoCoordinador: `100000${n}`,
        telefonoCoordinador: '3000000001',
        direccionCoordinador: 'Calle 4 # 5-6',
        departamentoCoordinador: 'Antioquia',
        municipioCoordinador: 'Medellín',
        emailCoordinador: `coordinador${n}@e2e.test`,
        claveCoordinador: CLAVE,
      })
      .expect(201);

    const coordinador = { id: body.coordinador.id, token: await iniciarSesion(`coordinador${n}@e2e.test`) };
    const profesor = await crearPersona('profesores', coordinador.token, `profesor${n}@e2e.test`);
    const estudiante = await crearPersona('estudiantes', coordinador.token, `estudiante${n}@e2e.test`);

    const curso = await http()
      .post('/api/cursos')
      .set(con(coordinador.token))
      .send({ nombre: `Curso ${n}`, descripcion: 'Original', profesorId: profesor.id })
      .expect(201);
    const matricula = await http()
      .post('/api/matriculas')
      .set(con(coordinador.token))
      .send({ cursoId: curso.body.id, estudianteId: estudiante.id })
      .expect(201);
    const material = await http()
      .post('/api/materiales')
      .set(con(profesor.token))
      .send({ cursoId: curso.body.id, titulo: `Guía ${n}`, archivoUrl: 'https://ejemplo.test/guia.pdf' })
      .expect(201);
    const nota = await http()
      .post('/api/notas')
      .set(con(profesor.token))
      .send({
        cursoId: curso.body.id,
        estudianteId: estudiante.id,
        valor: NOTA_BAJA,
        descripcion: 'Taller',
        fecha: FECHA,
      })
      .expect(201);
    // Una ausencia genera la notificación que luego intentaremos leer desde otra institución.
    await http()
      .post('/api/asistencia')
      .set(con(profesor.token))
      .send({ cursoId: curso.body.id, estudianteId: estudiante.id, fecha: FECHA, estado: 'ausente' })
      .expect(201);

    return {
      id: body.institucion.id,
      nombre,
      coordinador,
      profesor,
      estudiante,
      cursoId: curso.body.id,
      matriculaId: matricula.body.id,
      materialId: material.body.id,
      notaId: nota.body.id,
    };
  }

  beforeAll(async () => {
    await prepararBaseDeDatos();
    process.env.SUPERADMIN_EMAIL = SUPERADMIN.email;
    process.env.SUPERADMIN_CLAVE = SUPERADMIN.clave;
    process.env.JWT_SECRETO = process.env.JWT_SECRETO ?? 'secreto-para-pruebas-e2e-no-usar-en-produccion';
    process.env.RESEND_API_KEY = ''; // nunca se envían correos reales
    process.env.LIMITE_LOGIN = '100000'; // la prueba inicia sesión decenas de veces desde un mismo cliente

    // Se importa después de fijar el entorno: la configuración se lee al cargar el módulo.
    const { AppModule } = await import('../src/app.module');
    const { configurarApp } = await import('../src/configurar-app');
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modulo.createNestApplication();
    configurarApp(app);
    await app.init();

    superToken = await iniciarSesion(SUPERADMIN.email, SUPERADMIN.clave);
    a = await crearInstitucion(1);
    b = await crearInstitucion(2);
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('cursos', () => {
    it('cada coordinador lista sólo los cursos de su institución', async () => {
      const deA = await http().get('/api/cursos').set(con(a.coordinador.token)).expect(200);
      const deB = await http().get('/api/cursos').set(con(b.coordinador.token)).expect(200);

      expect(deA.body.map((c: { id: string }) => c.id)).toEqual([a.cursoId]);
      expect(deB.body.map((c: { id: string }) => c.id)).toEqual([b.cursoId]);
    });

    it('no puede leer, modificar ni borrar un curso de otra institución', async () => {
      const auth = con(b.coordinador.token);

      await http().get(`/api/cursos/${a.cursoId}`).set(auth).expect(404);
      await http().patch(`/api/cursos/${a.cursoId}`).set(auth).send({ nombre: 'Hackeado' }).expect(404);
      await http().delete(`/api/cursos/${a.cursoId}`).set(auth).expect(404);

      const intacto = await http().get(`/api/cursos/${a.cursoId}`).set(con(a.coordinador.token)).expect(200);
      expect(intacto.body.nombre).toBe('Curso 1');
    });

    it('no puede asignar a su curso un profesor de otra institución', async () => {
      await http()
        .patch(`/api/cursos/${b.cursoId}`)
        .set(con(b.coordinador.token))
        .send({ profesorId: a.profesor.id })
        .expect(403);
    });
  });

  describe('usuarios', () => {
    it('cada coordinador lista sólo sus profesores y estudiantes', async () => {
      const profesores = await http().get('/api/usuarios/profesores').set(con(b.coordinador.token)).expect(200);
      const estudiantes = await http().get('/api/usuarios/estudiantes').set(con(b.coordinador.token)).expect(200);

      expect(profesores.body.map((u: { id: string }) => u.id)).toEqual([b.profesor.id]);
      expect(estudiantes.body.map((u: { id: string }) => u.id)).toEqual([b.estudiante.id]);
    });

    it('un profesor ve sólo a los estudiantes de sus cursos', async () => {
      const { body } = await http().get('/api/usuarios/estudiantes').set(con(a.profesor.token)).expect(200);

      expect(body.map((u: { id: string }) => u.id)).toEqual([a.estudiante.id]);
    });

    it('no puede restablecer la clave de un usuario de otra institución', async () => {
      await http()
        .patch(`/api/usuarios/${a.estudiante.id}/clave`)
        .set(con(b.coordinador.token))
        .send({ claveNueva: 'ClaveNueva123' })
        .expect(404);

      await iniciarSesion('estudiante1@e2e.test', CLAVE);
    });
  });

  describe('matrículas', () => {
    it('no puede matricular a un estudiante ajeno en su curso ni al suyo en un curso ajeno', async () => {
      const auth = con(b.coordinador.token);

      await http()
        .post('/api/matriculas')
        .set(auth)
        .send({ cursoId: b.cursoId, estudianteId: a.estudiante.id })
        .expect(403);
      await http()
        .post('/api/matriculas')
        .set(auth)
        .send({ cursoId: a.cursoId, estudianteId: b.estudiante.id })
        .expect(403);
    });

    it('no puede ver ni retirar las matrículas de otra institución', async () => {
      const auth = con(b.coordinador.token);

      await http().get(`/api/matriculas/curso/${a.cursoId}`).set(auth).expect(404);
      await http().delete(`/api/matriculas/${a.matriculaId}`).set(auth).expect(404);

      const { body } = await http().get(`/api/matriculas/curso/${a.cursoId}`).set(con(a.coordinador.token)).expect(200);
      expect(body).toHaveLength(1);
    });

    it('un estudiante ve sólo sus propias matrículas', async () => {
      const { body } = await http().get('/api/matriculas/mias').set(con(b.estudiante.token)).expect(200);

      expect(body.map((m: { cursoId: string }) => m.cursoId)).toEqual([b.cursoId]);
    });
  });

  describe('asistencia, notas y material', () => {
    it('un profesor no puede registrar nada en un curso de otra institución', async () => {
      const auth = con(b.profesor.token);

      await http()
        .post('/api/asistencia')
        .set(auth)
        .send({ cursoId: a.cursoId, estudianteId: a.estudiante.id, fecha: FECHA, estado: 'presente' })
        .expect(403);
      await http()
        .post('/api/notas')
        .set(auth)
        .send({ cursoId: a.cursoId, estudianteId: a.estudiante.id, valor: 5, descripcion: 'Taller', fecha: FECHA })
        .expect(403);
      await http()
        .post('/api/materiales')
        .set(auth)
        .send({ cursoId: a.cursoId, titulo: 'Intruso', archivoUrl: 'https://ejemplo.test/x.pdf' })
        .expect(403);
    });

    it('no puede consultar la asistencia, las notas ni el material de otra institución', async () => {
      const auth = con(b.coordinador.token);

      await http().get(`/api/asistencia/curso/${a.cursoId}`).set(auth).expect(404);
      await http().get(`/api/notas/curso/${a.cursoId}`).set(auth).expect(404);
      await http().get(`/api/materiales/curso/${a.cursoId}`).set(auth).expect(404);
    });

    it('no puede modificar una nota ni borrar un material de otra institución', async () => {
      const auth = con(b.profesor.token);

      await http().patch(`/api/notas/${a.notaId}`).set(auth).send({ valor: 5 }).expect(404);
      await http().delete(`/api/materiales/curso/${b.cursoId}/${a.materialId}`).set(auth).expect(404);

      const notas = await http().get(`/api/notas/curso/${a.cursoId}`).set(con(a.profesor.token)).expect(200);
      const materiales = await http().get(`/api/materiales/curso/${a.cursoId}`).set(con(a.profesor.token)).expect(200);
      expect(notas.body[0].valor).toBe(NOTA_BAJA);
      expect(materiales.body).toHaveLength(1);
    });

    it('un estudiante no recibe notas ni asistencia de otra institución', async () => {
      const notas = await http().get('/api/notas/mias').set(con(b.estudiante.token)).expect(200);
      const asistencia = await http().get('/api/asistencia/mia').set(con(b.estudiante.token)).expect(200);

      expect(notas.body.map((n: { id: string }) => n.id)).not.toContain(a.notaId);
      expect(asistencia.body.every((r: { institucionId: string }) => r.institucionId === b.id)).toBe(true);
    });
  });

  describe('notificaciones', () => {
    it('cada estudiante ve sólo las suyas y no puede marcar las de otro', async () => {
      const propias = await http().get('/api/notificaciones').set(con(a.estudiante.token)).expect(200);
      expect(propias.body).toHaveLength(3); // material nuevo, nota baja e inasistencia
      const ajenas = propias.body.map((n: { id: string }) => n.id);

      const deB = await http().get('/api/notificaciones').set(con(b.estudiante.token)).expect(200);
      expect(deB.body.map((n: { id: string }) => n.id).filter((id: string) => ajenas.includes(id))).toEqual([]);

      await http().patch(`/api/notificaciones/${ajenas[0]}/leida`).set(con(b.estudiante.token)).expect(204);

      const { body } = await http().get('/api/notificaciones/no-leidas').set(con(a.estudiante.token)).expect(200);
      expect(body.cantidad).toBe(3);
    });
  });

  describe('institución actual', () => {
    it('cada coordinador consulta y edita sólo su propia institución', async () => {
      const propia = await http().get('/api/instituciones/actual').set(con(a.coordinador.token)).expect(200);
      expect(propia.body.id).toBe(a.id);

      await http()
        .patch('/api/instituciones/actual')
        .set(con(a.coordinador.token))
        .send({ descripcion: 'Editada por A' })
        .expect(200);

      const otra = await http().get('/api/instituciones/actual').set(con(b.coordinador.token)).expect(200);
      expect(otra.body.id).toBe(b.id);
      expect(otra.body.descripcion).not.toBe('Editada por A');
    });
  });

  describe('el cliente no puede elegir la institución', () => {
    it('rechaza un institucionId en el cuerpo de la petición', async () => {
      await http()
        .post('/api/cursos')
        .set(con(b.coordinador.token))
        .send({ nombre: 'Curso colado', institucionId: a.id })
        .expect(400);
    });

    it('ignora un institucionId en la consulta', async () => {
      const { body } = await http().get(`/api/cursos?institucionId=${a.id}`).set(con(b.coordinador.token)).expect(200);

      expect(body.map((c: { id: string }) => c.id)).toEqual([b.cursoId]);
    });

    it('usa la institución guardada, no la que traiga el token', async () => {
      const jwt = app.get(JwtService, { strict: false });
      const falsificado = jwt.sign({ sub: b.coordinador.id, institucionId: a.id, rol: 'coordinador' });

      const { body } = await http().get('/api/cursos').set(con(falsificado)).expect(200);

      expect(body.map((c: { id: string }) => c.id)).toEqual([b.cursoId]);
    });
  });

  describe('acceso al panel del superadministrador', () => {
    it.each(['coordinador', 'profesor', 'estudiante'] as const)('está prohibido para un %s', async (rol) => {
      await http().get('/api/superadministrador/instituciones').set(con(a[rol].token)).expect(403);
    });

    it('exige iniciar sesión', async () => {
      await http().get('/api/cursos').expect(401);
      await http().get('/api/superadministrador/instituciones').expect(401);
    });

    it('el superadministrador sí ve ambas instituciones', async () => {
      const { body } = await http().get('/api/superadministrador/instituciones').set(con(superToken)).expect(200);

      expect(body.map((i: { id: string }) => i.id).sort()).toEqual([a.id, b.id].sort());
    });
  });
});
