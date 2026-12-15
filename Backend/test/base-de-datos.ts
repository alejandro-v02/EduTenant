import { config as cargarEnv } from 'dotenv';
import { Client } from 'pg';

/**
 * Prepara una base de datos vacía y exclusiva para las pruebas de extremo a extremo.
 * Se borra y se vuelve a crear en cada ejecución, por eso el nombre debe terminar en
 * `_e2e`: así es imposible apuntar por error a la base de desarrollo.
 */
export async function prepararBaseDeDatos(): Promise<void> {
  cargarEnv();

  const nombre = process.env.E2E_DB_NOMBRE ?? 'edutenant_e2e';
  if (!/^[a-z0-9_]+_e2e$/.test(nombre)) {
    throw new Error(`E2E_DB_NOMBRE debe terminar en "_e2e" (recibido: "${nombre}")`);
  }
  process.env.DB_NOMBRE = nombre;

  const cliente = new Client({
    host: process.env.DB_HOST ?? 'localhost',
    port: parseInt(process.env.DB_PUERTO ?? '5432', 10),
    user: process.env.DB_USUARIO ?? 'edutenant',
    password: process.env.DB_CLAVE ?? 'edutenant',
    database: 'postgres',
  });

  await cliente.connect();
  try {
    await cliente.query(`DROP DATABASE IF EXISTS ${nombre} WITH (FORCE)`);
    await cliente.query(`CREATE DATABASE ${nombre}`);
  } finally {
    await cliente.end();
  }

  // El esquema se crea con las migraciones, igual que en producción. Se importa aquí
  // porque la configuración lee DB_NOMBRE al cargarse.
  const { default: origenDeDatos } = await import('../src/config/typeorm.config');
  await origenDeDatos.initialize();
  try {
    await origenDeDatos.runMigrations();
  } finally {
    await origenDeDatos.destroy();
  }
}
