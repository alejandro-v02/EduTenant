/**
 * Orígenes del navegador autorizados a llamar a la API: el del frontend (FRONTEND_URL) más los
 * que se listen, separados por comas, en CORS_ORIGENES.
 */
export function origenesPermitidos(entorno: NodeJS.ProcessEnv = process.env): string[] {
  const frontend = new URL(entorno.FRONTEND_URL ?? 'http://localhost:5173').origin;
  const adicionales = (entorno.CORS_ORIGENES ?? '')
    .split(',')
    .map((origen) => origen.trim())
    .filter(Boolean);
  return [...new Set([frontend, ...adicionales])];
}

export default () => ({
  puerto: parseInt(process.env.PUERTO ?? '3000', 10),
  baseDeDatos: {
    host: process.env.DB_HOST ?? 'localhost',
    puerto: parseInt(process.env.DB_PUERTO ?? '5432', 10),
    usuario: process.env.DB_USUARIO ?? 'edutenant',
    clave: process.env.DB_CLAVE ?? 'edutenant',
    nombre: process.env.DB_NOMBRE ?? 'edutenant',
  },
  jwt: {
    // Obligatorio y validado en validar-entorno.ts: no hay valor por defecto a propósito.
    secreto: process.env.JWT_SECRETO as string,
    // Corta porque el cliente la renueva sola con la cookie de sesión.
    expiracion: process.env.JWT_EXPIRACION ?? '15m',
  },
  superadmin: {
    email: process.env.SUPERADMIN_EMAIL,
    clave: process.env.SUPERADMIN_CLAVE,
  },
  sesion: {
    // Días que una sesión puede renovarse sin volver a escribir la contraseña.
    dias: parseInt(process.env.SESION_DIAS ?? '7', 10),
    sameSite: process.env.COOKIE_SAMESITE ?? 'lax',
    soloHttps: process.env.NODE_ENV === 'production',
  },
  limites: {
    // Intentos permitidos por cliente en cada ventana de tiempo.
    ventanaMs: 60_000,
    login: parseInt(process.env.LIMITE_LOGIN ?? '10', 10),
    recuperacion: parseInt(process.env.LIMITE_RECUPERACION ?? '5', 10),
  },
  cors: {
    origenes: origenesPermitidos(),
  },
  correo: {
    apiKey: process.env.RESEND_API_KEY,
    remitente: process.env.EMAIL_REMITENTE ?? 'Skolar <onboarding@resend.dev>',
    urlFrontend: process.env.FRONTEND_URL ?? 'http://localhost:5173',
  },
});
