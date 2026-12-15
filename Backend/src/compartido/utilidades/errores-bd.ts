import { QueryFailedError } from 'typeorm';

/** Código de PostgreSQL de un error de consulta, si lo es. */
function codigoPostgres(error: unknown): string | undefined {
  return error instanceof QueryFailedError ? (error.driverError as { code?: string }).code : undefined;
}

export const violaClaveForanea = (error: unknown): boolean => codigoPostgres(error) === '23503';

export const violaUnicidad = (error: unknown): boolean => codigoPostgres(error) === '23505';
