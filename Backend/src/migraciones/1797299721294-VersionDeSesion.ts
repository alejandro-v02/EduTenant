import { MigrationInterface, QueryRunner } from 'typeorm';

export class VersionDeSesion1797299721294 implements MigrationInterface {
  name = 'VersionDeSesion1797299721294';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "usuarios" ADD "version_sesion" integer NOT NULL DEFAULT '0'`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "usuarios" DROP COLUMN "version_sesion"`);
  }
}
