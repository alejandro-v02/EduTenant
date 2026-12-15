import 'reflect-metadata';
import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  Min,
  MinLength,
  ValidateIf,
  validateSync,
} from 'class-validator';

/** Variables que sólo cuentan si traen un valor: una variable vacía equivale a no definirla. */
const vacioEsNoDefinido = () => Transform(({ value }) => (value === '' ? undefined : value));

/** El superadministrador inicial necesita correo y clave a la vez: basta que uno esté para exigir ambos. */
const siSeDefineAlgunDatoDelSuperadmin = (entorno: VariablesDeEntorno) =>
  entorno.SUPERADMIN_EMAIL !== undefined || entorno.SUPERADMIN_CLAVE !== undefined;

const LARGO_MINIMO_SECRETO_JWT = 32;

/** Valores de ejemplo que nunca deben llegar a producción: están publicados en el repositorio. */
const SECRETOS_DE_EJEMPLO = ['cambia-este-secreto-en-produccion', 'secreto-inseguro-cambiar'];

const PUERTO = { message: 'debe ser un puerto válido (entero entre 1 y 65535)' };
const LIMITE = { message: 'debe ser un número entero de intentos por minuto (1 o más)' };
const DIAS_SESION = { message: 'debe ser un número de días entre 1 y 90' };
const TEXTO = { message: 'no puede estar vacía' };

/** Variables de entorno que lee la aplicación. Todas son opcionales: tienen valor por defecto. */
class VariablesDeEntorno {
  @IsOptional()
  @Type(() => Number)
  @IsInt(PUERTO)
  @Min(1, PUERTO)
  @Max(65535, PUERTO)
  PUERTO?: number;

  @IsOptional()
  @IsString(TEXTO)
  @MinLength(1, TEXTO)
  DB_HOST?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt(PUERTO)
  @Min(1, PUERTO)
  @Max(65535, PUERTO)
  DB_PUERTO?: number;

  @IsOptional()
  @IsString(TEXTO)
  @MinLength(1, TEXTO)
  DB_USUARIO?: string;

  @IsOptional()
  @IsString(TEXTO)
  @MinLength(1, TEXTO)
  DB_CLAVE?: string;

  @IsOptional()
  @IsString(TEXTO)
  @MinLength(1, TEXTO)
  DB_NOMBRE?: string;

  /** Obligatorio: con un valor conocido de antemano cualquiera podría firmar sesiones falsas. */
  @IsString({ message: 'es obligatorio: define un secreto largo y aleatorio' })
  @MinLength(LARGO_MINIMO_SECRETO_JWT, {
    message: `debe tener al menos ${LARGO_MINIMO_SECRETO_JWT} caracteres (genera uno con: node -e "console.log(require('crypto').randomBytes(48).toString('hex'))")`,
  })
  JWT_SECRETO!: string;

  @IsOptional()
  @Matches(/^\d+(ms|s|m|h|d|w|y)?$/, {
    message: 'debe ser una duración como "8h", "30m", "7d" o un número de segundos',
  })
  JWT_EXPIRACION?: string;

  @vacioEsNoDefinido()
  @ValidateIf(siSeDefineAlgunDatoDelSuperadmin)
  @IsEmail({}, { message: 'debe ser un correo válido y definirse junto con SUPERADMIN_CLAVE' })
  SUPERADMIN_EMAIL?: string;

  @vacioEsNoDefinido()
  @ValidateIf(siSeDefineAlgunDatoDelSuperadmin)
  @MinLength(8, { message: 'debe tener al menos 8 caracteres y definirse junto con SUPERADMIN_EMAIL' })
  SUPERADMIN_CLAVE?: string;

  @vacioEsNoDefinido()
  @IsOptional()
  @IsString(TEXTO)
  RESEND_API_KEY?: string;

  @IsOptional()
  @IsString(TEXTO)
  @MinLength(1, TEXTO)
  EMAIL_REMITENTE?: string;

  @IsOptional()
  @IsUrl(
    { protocols: ['http', 'https'], require_protocol: true, require_tld: false },
    { message: 'debe ser una dirección completa que empiece por http:// o https://' },
  )
  FRONTEND_URL?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt(LIMITE)
  @Min(1, LIMITE)
  @Max(100000, LIMITE)
  LIMITE_LOGIN?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt(LIMITE)
  @Min(1, LIMITE)
  @Max(100000, LIMITE)
  LIMITE_RECUPERACION?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt(DIAS_SESION)
  @Min(1, DIAS_SESION)
  @Max(90, DIAS_SESION)
  SESION_DIAS?: number;

  @IsOptional()
  @IsIn(['lax', 'strict', 'none'], { message: 'debe ser "lax", "strict" o "none"' })
  COOKIE_SAMESITE?: string;

  @vacioEsNoDefinido()
  @IsOptional()
  @Matches(/^https?:\/\/[^\s,/]+(\s*,\s*https?:\/\/[^\s,/]+)*$/, {
    message: 'debe listar orígenes completos separados por comas, sin ruta (ej. https://skolar.ejemplo.com)',
  })
  CORS_ORIGENES?: string;
}

/**
 * Revisa las variables de entorno al arrancar y, si alguna es inválida, detiene la aplicación
 * con un mensaje que las lista todas (en vez de fallar más tarde con un error confuso).
 * Devuelve la configuración tal como llegó, sin transformarla.
 */
export function validarEntorno(entorno: Record<string, unknown>): Record<string, unknown> {
  const variables = plainToInstance(VariablesDeEntorno, entorno);
  const errores = validateSync(variables);

  const detalle = errores.flatMap((error) =>
    [...new Set(Object.values(error.constraints ?? {}))].map((mensaje) => `  - ${error.property}: ${mensaje}`),
  );
  if (entorno.NODE_ENV === 'production' && SECRETOS_DE_EJEMPLO.includes(String(entorno.JWT_SECRETO))) {
    detalle.push('  - JWT_SECRETO: es el valor de ejemplo del repositorio; en producción debes usar uno propio');
  }

  if (detalle.length > 0) {
    throw new Error(`Configuración de entorno inválida:\n${detalle.join('\n')}`);
  }

  return entorno;
}
