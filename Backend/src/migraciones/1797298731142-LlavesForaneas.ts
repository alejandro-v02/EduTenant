import { MigrationInterface, QueryRunner } from 'typeorm';

/** [tabla, columna, tabla referida] de cada llave que crea esta migración. */
const REFERENCIAS: [string, string, string][] = [
  ['usuarios', 'institucion_id', 'instituciones'],
  ['cursos', 'institucion_id', 'instituciones'],
  ['cursos', 'profesor_id', 'usuarios'],
  ['matriculas', 'institucion_id', 'instituciones'],
  ['matriculas', 'curso_id', 'cursos'],
  ['matriculas', 'estudiante_id', 'usuarios'],
  ['asistencias', 'institucion_id', 'instituciones'],
  ['asistencias', 'curso_id', 'cursos'],
  ['asistencias', 'estudiante_id', 'usuarios'],
  ['notas', 'institucion_id', 'instituciones'],
  ['notas', 'curso_id', 'cursos'],
  ['notas', 'estudiante_id', 'usuarios'],
  ['materiales', 'institucion_id', 'instituciones'],
  ['materiales', 'curso_id', 'cursos'],
  ['materiales', 'publicado_por', 'usuarios'],
  ['notificaciones', 'institucion_id', 'instituciones'],
  ['notificaciones', 'usuario_id', 'usuarios'],
];

export class LlavesForaneas1797298731142 implements MigrationInterface {
  name = 'LlavesForaneas1797298731142';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Antes no había llaves foráneas, así que pueden quedar filas que apuntan a algo ya borrado.
    // No se eliminan automáticamente: se informa para que alguien decida qué hacer con ellas.
    const huerfanas: string[] = [];
    for (const [tabla, columna, referida] of REFERENCIAS) {
      const [{ total }] = await queryRunner.query(
        `SELECT COUNT(*)::int AS total FROM "${tabla}" h WHERE h."${columna}" IS NOT NULL ` +
          `AND NOT EXISTS (SELECT 1 FROM "${referida}" r WHERE r."id" = h."${columna}")`,
      );
      if (total > 0) huerfanas.push(`  - ${tabla}.${columna}: ${total} fila(s) sin registro en ${referida}`);
    }
    if (huerfanas.length > 0) {
      throw new Error(`Hay datos huérfanos; corrígelos antes de migrar:\n${huerfanas.join('\n')}`);
    }

    await queryRunner.query(
      `ALTER TABLE "usuarios" ADD CONSTRAINT "FK_38dcba13a9fe5b43e50ea013803" FOREIGN KEY ("institucion_id") REFERENCES "instituciones"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notificaciones" ADD CONSTRAINT "FK_e90b1f89a4c5963d0034282b899" FOREIGN KEY ("institucion_id") REFERENCES "instituciones"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notificaciones" ADD CONSTRAINT "FK_2c6341d5bd206ff522b35aa6b69" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cursos" ADD CONSTRAINT "FK_d6e0ce42aba5e19da4d5329fc46" FOREIGN KEY ("institucion_id") REFERENCES "instituciones"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "cursos" ADD CONSTRAINT "FK_0761bc4ed85bed6ef846ac5d1b6" FOREIGN KEY ("profesor_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notas" ADD CONSTRAINT "FK_ec4baae297c6242d2b130ce3b78" FOREIGN KEY ("institucion_id") REFERENCES "instituciones"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notas" ADD CONSTRAINT "FK_ac1fcff92c9311d815bd0059774" FOREIGN KEY ("curso_id") REFERENCES "cursos"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notas" ADD CONSTRAINT "FK_08c68215682d0f40814f2a2da9b" FOREIGN KEY ("estudiante_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "materiales" ADD CONSTRAINT "FK_413a13a674db8d3f09f1aeae44b" FOREIGN KEY ("institucion_id") REFERENCES "instituciones"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "materiales" ADD CONSTRAINT "FK_7368ba2624f141c11b4f0a79f7d" FOREIGN KEY ("curso_id") REFERENCES "cursos"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "materiales" ADD CONSTRAINT "FK_7c4da03f050bb6c40bf1b164efb" FOREIGN KEY ("publicado_por") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "matriculas" ADD CONSTRAINT "FK_64075896010bacedbfeced2baea" FOREIGN KEY ("institucion_id") REFERENCES "instituciones"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "matriculas" ADD CONSTRAINT "FK_de4dc94e001d9d72471c4937c50" FOREIGN KEY ("curso_id") REFERENCES "cursos"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "matriculas" ADD CONSTRAINT "FK_12610cedecedccac6383361b8c0" FOREIGN KEY ("estudiante_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "asistencias" ADD CONSTRAINT "FK_ec96f54fa7369a23dc0fc9586ea" FOREIGN KEY ("institucion_id") REFERENCES "instituciones"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "asistencias" ADD CONSTRAINT "FK_a260be20c7e0f6f8336d3045156" FOREIGN KEY ("curso_id") REFERENCES "cursos"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "asistencias" ADD CONSTRAINT "FK_11500c6b636d8af7cd8da3df0ec" FOREIGN KEY ("estudiante_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "asistencias" DROP CONSTRAINT "FK_11500c6b636d8af7cd8da3df0ec"`);
    await queryRunner.query(`ALTER TABLE "asistencias" DROP CONSTRAINT "FK_a260be20c7e0f6f8336d3045156"`);
    await queryRunner.query(`ALTER TABLE "asistencias" DROP CONSTRAINT "FK_ec96f54fa7369a23dc0fc9586ea"`);
    await queryRunner.query(`ALTER TABLE "matriculas" DROP CONSTRAINT "FK_12610cedecedccac6383361b8c0"`);
    await queryRunner.query(`ALTER TABLE "matriculas" DROP CONSTRAINT "FK_de4dc94e001d9d72471c4937c50"`);
    await queryRunner.query(`ALTER TABLE "matriculas" DROP CONSTRAINT "FK_64075896010bacedbfeced2baea"`);
    await queryRunner.query(`ALTER TABLE "materiales" DROP CONSTRAINT "FK_7c4da03f050bb6c40bf1b164efb"`);
    await queryRunner.query(`ALTER TABLE "materiales" DROP CONSTRAINT "FK_7368ba2624f141c11b4f0a79f7d"`);
    await queryRunner.query(`ALTER TABLE "materiales" DROP CONSTRAINT "FK_413a13a674db8d3f09f1aeae44b"`);
    await queryRunner.query(`ALTER TABLE "notas" DROP CONSTRAINT "FK_08c68215682d0f40814f2a2da9b"`);
    await queryRunner.query(`ALTER TABLE "notas" DROP CONSTRAINT "FK_ac1fcff92c9311d815bd0059774"`);
    await queryRunner.query(`ALTER TABLE "notas" DROP CONSTRAINT "FK_ec4baae297c6242d2b130ce3b78"`);
    await queryRunner.query(`ALTER TABLE "cursos" DROP CONSTRAINT "FK_0761bc4ed85bed6ef846ac5d1b6"`);
    await queryRunner.query(`ALTER TABLE "cursos" DROP CONSTRAINT "FK_d6e0ce42aba5e19da4d5329fc46"`);
    await queryRunner.query(`ALTER TABLE "notificaciones" DROP CONSTRAINT "FK_2c6341d5bd206ff522b35aa6b69"`);
    await queryRunner.query(`ALTER TABLE "notificaciones" DROP CONSTRAINT "FK_e90b1f89a4c5963d0034282b899"`);
    await queryRunner.query(`ALTER TABLE "usuarios" DROP CONSTRAINT "FK_38dcba13a9fe5b43e50ea013803"`);
  }
}
