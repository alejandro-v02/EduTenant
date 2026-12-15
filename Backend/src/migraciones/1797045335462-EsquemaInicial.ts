import { MigrationInterface, QueryRunner } from 'typeorm';

const TABLAS = [
  'usuarios',
  'instituciones',
  'cursos',
  'matriculas',
  'asistencias',
  'notas',
  'materiales',
  'notificaciones',
];

export class EsquemaInicial1797045335462 implements MigrationInterface {
  name = 'EsquemaInicial1797045335462';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Las bases creadas antes de las migraciones (con synchronize) ya tienen este esquema:
    // se registra como aplicada sin tocar sus datos.
    const existentes = await Promise.all(TABLAS.map((tabla) => queryRunner.hasTable(tabla)));
    if (existentes.every(Boolean)) {
      return;
    }

    // Proporciona uuid_generate_v4(), que usan las claves primarias.
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(
      `CREATE TYPE "public"."usuarios_rol_enum" AS ENUM('superadministrador', 'coordinador', 'profesor', 'estudiante')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."usuarios_tipo_documento_enum" AS ENUM('cedula_ciudadania', 'cedula_extranjeria', 'tarjeta_identidad', 'pasaporte')`,
    );
    await queryRunner.query(
      `CREATE TABLE "usuarios" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "institucion_id" uuid, "nombre" character varying NOT NULL, "apellido" character varying, "email" character varying NOT NULL, "password_hash" character varying NOT NULL, "rol" "public"."usuarios_rol_enum" NOT NULL, "activo" boolean NOT NULL DEFAULT true, "tipo_documento" "public"."usuarios_tipo_documento_enum", "numero_documento" character varying, "telefono" character varying, "direccion" character varying, "departamento" character varying, "municipio" character varying, "fecha_nacimiento" date, "token_recuperacion" character varying, "token_recuperacion_expira" TIMESTAMP WITH TIME ZONE, "creado_en" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d7281c63c176e152e4c531594a8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_446adfc18b35418aac32ae0b7b" ON "usuarios" ("email") `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_0b48a4e45085ae09bf29b2bd27" ON "usuarios" ("numero_documento") WHERE numero_documento IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_a2b0168b0d90a4841d6d1aad65" ON "usuarios" ("token_recuperacion") WHERE token_recuperacion IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."notificaciones_tipo_enum" AS ENUM('inasistencia', 'nota_baja', 'material_nuevo')`,
    );
    await queryRunner.query(
      `CREATE TABLE "notificaciones" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "institucion_id" uuid NOT NULL, "usuario_id" uuid NOT NULL, "tipo" "public"."notificaciones_tipo_enum" NOT NULL, "titulo" character varying NOT NULL, "mensaje" character varying NOT NULL, "enlace" character varying, "leida" boolean NOT NULL DEFAULT false, "creada_en" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_a9d32a419ff58b53a38b5ef85d4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_2c6341d5bd206ff522b35aa6b6" ON "notificaciones" ("usuario_id") `);
    await queryRunner.query(
      `CREATE TABLE "notas" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "institucion_id" uuid NOT NULL, "curso_id" uuid NOT NULL, "estudiante_id" uuid NOT NULL, "valor" numeric(4,2) NOT NULL, "descripcion" character varying NOT NULL, "fecha" date NOT NULL, "creado_en" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_1f3d47f136b291534c128bb4516" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1d2bbb78ad35e7100deeb79656" ON "notas" ("institucion_id", "curso_id", "estudiante_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "matriculas" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "institucion_id" uuid NOT NULL, "curso_id" uuid NOT NULL, "estudiante_id" uuid NOT NULL, "fecha_matricula" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_4426123ba70495e947e719693b6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_db5bd6eaf6d50c9b6cdbf1d918" ON "matriculas" ("institucion_id", "curso_id", "estudiante_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "materiales" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "institucion_id" uuid NOT NULL, "curso_id" uuid NOT NULL, "titulo" character varying NOT NULL, "archivo_url" character varying NOT NULL, "publicado_por" uuid NOT NULL, "fecha" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_bdb2febb21ca2abcdd52ec12559" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c4ece0d2b28b0e3255bef560ee" ON "materiales" ("institucion_id", "curso_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "instituciones" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "nombre" character varying NOT NULL, "slug" character varying NOT NULL, "plan" character varying NOT NULL DEFAULT 'basico', "activo" boolean NOT NULL DEFAULT true, "direccion" character varying, "telefono" character varying, "email" character varying, "departamento" character varying, "municipio" character varying, "descripcion" text, "creado_en" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_26432f4088d2b4315c773421200" UNIQUE ("slug"), CONSTRAINT "PK_4be89b4d1536e4588a73f2247d8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE TYPE "public"."asistencias_estado_enum" AS ENUM('presente', 'ausente', 'tarde')`);
    await queryRunner.query(
      `CREATE TABLE "asistencias" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "institucion_id" uuid NOT NULL, "curso_id" uuid NOT NULL, "estudiante_id" uuid NOT NULL, "fecha" date NOT NULL, "estado" "public"."asistencias_estado_enum" NOT NULL, "creado_en" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_f7eb09d44d6c7dd4ccc6eb29af8" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_874b24d56e30c48f4ad0e2fb36" ON "asistencias" ("institucion_id", "curso_id", "estudiante_id", "fecha") `,
    );
    await queryRunner.query(
      `CREATE TABLE "cursos" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "institucion_id" uuid NOT NULL, "nombre" character varying NOT NULL, "descripcion" text, "profesor_id" uuid, "creado_en" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_391c5a635ef6b4bd0a46cb75653" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_d6e0ce42aba5e19da4d5329fc4" ON "cursos" ("institucion_id") `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_d6e0ce42aba5e19da4d5329fc4"`);
    await queryRunner.query(`DROP TABLE "cursos"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_874b24d56e30c48f4ad0e2fb36"`);
    await queryRunner.query(`DROP TABLE "asistencias"`);
    await queryRunner.query(`DROP TYPE "public"."asistencias_estado_enum"`);
    await queryRunner.query(`DROP TABLE "instituciones"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_c4ece0d2b28b0e3255bef560ee"`);
    await queryRunner.query(`DROP TABLE "materiales"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_db5bd6eaf6d50c9b6cdbf1d918"`);
    await queryRunner.query(`DROP TABLE "matriculas"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_1d2bbb78ad35e7100deeb79656"`);
    await queryRunner.query(`DROP TABLE "notas"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_2c6341d5bd206ff522b35aa6b6"`);
    await queryRunner.query(`DROP TABLE "notificaciones"`);
    await queryRunner.query(`DROP TYPE "public"."notificaciones_tipo_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a2b0168b0d90a4841d6d1aad65"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_0b48a4e45085ae09bf29b2bd27"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_446adfc18b35418aac32ae0b7b"`);
    await queryRunner.query(`DROP TABLE "usuarios"`);
    await queryRunner.query(`DROP TYPE "public"."usuarios_tipo_documento_enum"`);
    await queryRunner.query(`DROP TYPE "public"."usuarios_rol_enum"`);
  }
}
