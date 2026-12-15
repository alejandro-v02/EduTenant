import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { UMBRAL_NOTA_BAJA } from '../src/compartido/tipos/umbrales';
import { prepararBaseDeDatos } from './base-de-datos';

export const CLAVE = 'Clave12345';
export const FECHA = '2026-11-30';
export const SUPERADMIN = { email: 'super@e2e.test', clave: CLAVE };
/** Una nota baja en cualquier escala: genera notificación para el estudiante. */
export const NOTA_BAJA = UMBRAL_NOTA_BAJA - 1;

export interface Persona {
  id: string;
  token: string;
}

/** Todo lo que se crea para una institución, junto con sus identificadores y sesiones. */
export interface Institucion {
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

export const con = (token: string) => ({ Authorization: `Bearer ${token}` });

/** Levanta la aplicación completa sobre una base de datos recién migrada. */
export async function arrancarApp(): Promise<INestApplication> {
  await prepararBaseDeDatos();
  process.env.SUPERADMIN_EMAIL = SUPERADMIN.email;
  process.env.SUPERADMIN_CLAVE = SUPERADMIN.clave;
  process.env.JWT_SECRETO = process.env.JWT_SECRETO ?? 'secreto-para-pruebas-e2e-no-usar-en-produccion';
  process.env.RESEND_API_KEY = ''; // nunca se envían correos reales
  process.env.LIMITE_LOGIN = '100000'; // las pruebas inician sesión decenas de veces desde un mismo cliente

  // Se importa después de fijar el entorno: la configuración se lee al cargar el módulo.
  const { AppModule } = await import('../src/app.module');
  const { configurarApp } = await import('../src/configurar-app');
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = modulo.createNestApplication();
  configurarApp(app);
  await app.init();
  return app;
}

export async function iniciarSesion(app: INestApplication, email: string, clave = CLAVE): Promise<string> {
  const { body } = await request(app.getHttpServer())
    .post('/api/autenticacion/login')
    .send({ email, clave })
    .expect(200);
  return body.tokenAcceso;
}

async function crearPersona(
  app: INestApplication,
  tipo: 'profesores' | 'estudiantes',
  coordinador: string,
  correo: string,
): Promise<Persona> {
  const { body } = await request(app.getHttpServer())
    .post(`/api/usuarios/${tipo}`)
    .set(con(coordinador))
    .send({ nombre: correo.split('@')[0], email: correo, clave: CLAVE })
    .expect(201);
  return { id: body.id, token: await iniciarSesion(app, correo) };
}

/** Datos para crear la institución número `n`; cada número produce identificadores distintos. */
export function datosInstitucion(n: number) {
  return {
    nombreInstitucion: `Colegio ${n}`,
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
  };
}

/** Crea una institución con coordinador, profesor, estudiante, curso y sus registros. */
export async function crearInstitucion(app: INestApplication, superToken: string, n: number): Promise<Institucion> {
  const http = () => request(app.getHttpServer());
  const datos = datosInstitucion(n);
  const { body } = await http()
    .post('/api/superadministrador/instituciones')
    .set(con(superToken))
    .send(datos)
    .expect(201);

  const coordinador = { id: body.coordinador.id, token: await iniciarSesion(app, datos.emailCoordinador) };
  const profesor = await crearPersona(app, 'profesores', coordinador.token, `profesor${n}@e2e.test`);
  const estudiante = await crearPersona(app, 'estudiantes', coordinador.token, `estudiante${n}@e2e.test`);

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
  // Una ausencia genera además una notificación para el estudiante.
  await http()
    .post('/api/asistencia')
    .set(con(profesor.token))
    .send({ cursoId: curso.body.id, estudianteId: estudiante.id, fecha: FECHA, estado: 'ausente' })
    .expect(201);

  return {
    id: body.institucion.id,
    nombre: datos.nombreInstitucion,
    coordinador,
    profesor,
    estudiante,
    cursoId: curso.body.id,
    matriculaId: matricula.body.id,
    materialId: material.body.id,
    notaId: nota.body.id,
  };
}
