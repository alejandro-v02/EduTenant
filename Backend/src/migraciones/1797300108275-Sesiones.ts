import { MigrationInterface, QueryRunner } from 'typeorm';

export class Sesiones1797300108275 implements MigrationInterface {
  name = 'Sesiones1797300108275';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "sesiones" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "usuario_id" uuid NOT NULL, "version" integer NOT NULL, "token_hash" character varying NOT NULL, "expira_en" TIMESTAMP WITH TIME ZONE NOT NULL, "reemplazada_en" TIMESTAMP WITH TIME ZONE, "revocada_en" TIMESTAMP WITH TIME ZONE, "creado_en" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_e4237ef09f1dc217c1660f23253" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`CREATE INDEX "IDX_be14eb22d2e8fbf2ca6c3fe0d5" ON "sesiones" ("usuario_id") `);
    await queryRunner.query(`CREATE UNIQUE INDEX "IDX_91fcd282063ba2dc5ced2b835c" ON "sesiones" ("token_hash") `);
    await queryRunner.query(
      `ALTER TABLE "sesiones" ADD CONSTRAINT "FK_be14eb22d2e8fbf2ca6c3fe0d56" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "sesiones" DROP CONSTRAINT "FK_be14eb22d2e8fbf2ca6c3fe0d56"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_91fcd282063ba2dc5ced2b835c"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_be14eb22d2e8fbf2ca6c3fe0d5"`);
    await queryRunner.query(`DROP TABLE "sesiones"`);
  }
}
