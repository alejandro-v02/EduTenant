import { parse } from 'dotenv';
import { readFileSync } from 'fs';
import { join } from 'path';
import { validarEntorno } from './validar-entorno';

/** Mensaje de error que produce la validación, o `null` si el entorno es válido. */
function errorDe(entorno: Record<string, unknown>, incluirBase = true): string | null {
  try {
    validarEntorno(incluirBase ? { ...BASE, ...entorno } : entorno);
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

/** Entorno mínimo válido: lo único obligatorio es el secreto de JWT. */
const SECRETO = 'un-secreto-largo-de-mas-de-32-caracteres';
const BASE = { JWT_SECRETO: SECRETO };

describe('validarEntorno', () => {
  it('acepta el entorno mínimo: todo lo demás tiene valor por defecto', () => {
    expect(errorDe({})).toBeNull();
  });

  it('acepta el archivo .env.example tal como está', () => {
    const ejemplo = parse(readFileSync(join(__dirname, '../../.env.example')));

    expect(errorDe(ejemplo)).toBeNull();
  });

  it('devuelve la configuración sin transformarla ni quitarle variables ajenas', () => {
    const entorno = { ...BASE, PUERTO: '3000', PATH: '/usr/bin', OTRA: 'valor' };

    expect(validarEntorno(entorno)).toBe(entorno);
    expect(entorno).toEqual({ ...BASE, PUERTO: '3000', PATH: '/usr/bin', OTRA: 'valor' });
  });

  describe.each(['PUERTO', 'DB_PUERTO'])('%s', (variable) => {
    it.each(['1', '3000', '65535'])('acepta %s', (valor) => {
      expect(errorDe({ [variable]: valor })).toBeNull();
    });

    it.each(['0', '65536', '-5', '30.5', 'abc', ''])('rechaza "%s"', (valor) => {
      expect(errorDe({ [variable]: valor })).toContain(`${variable}: debe ser un puerto válido`);
    });
  });

  describe('variables de texto con valor por defecto', () => {
    it.each(['DB_HOST', 'DB_USUARIO', 'DB_CLAVE', 'DB_NOMBRE', 'EMAIL_REMITENTE'])(
      'rechaza que %s esté vacía, porque anularía el valor por defecto',
      (variable) => {
        expect(errorDe({ [variable]: '' })).toContain(`${variable}: no puede estar vacía`);
      },
    );
  });

  describe('JWT_SECRETO', () => {
    it('es obligatorio', () => {
      expect(errorDe({}, false)).toContain('JWT_SECRETO: es obligatorio');
      expect(errorDe({ JWT_SECRETO: undefined })).toContain('JWT_SECRETO: ');
    });

    it('no puede estar vacío', () => {
      expect(errorDe({ JWT_SECRETO: '' })).toContain('JWT_SECRETO: debe tener al menos 32 caracteres');
    });

    it('rechaza un secreto corto, fácil de adivinar', () => {
      expect(errorDe({ JWT_SECRETO: 'x'.repeat(31) })).toContain('JWT_SECRETO: debe tener al menos 32 caracteres');
    });

    it('acepta un secreto de 32 caracteres o más', () => {
      expect(errorDe({ JWT_SECRETO: 'x'.repeat(32) })).toBeNull();
      expect(errorDe({ JWT_SECRETO: 'x'.repeat(96) })).toBeNull();
    });

    it.each(['cambia-este-secreto-en-produccion', 'secreto-inseguro-cambiar'])(
      'rechaza en producción el valor de ejemplo "%s"',
      (secreto) => {
        expect(errorDe({ JWT_SECRETO: secreto, NODE_ENV: 'production' })).toContain(
          'JWT_SECRETO: es el valor de ejemplo',
        );
      },
    );

    it('permite el valor de ejemplo fuera de producción, para desarrollo', () => {
      expect(errorDe({ JWT_SECRETO: 'cambia-este-secreto-en-produccion' })).toBeNull();
      expect(errorDe({ JWT_SECRETO: 'cambia-este-secreto-en-produccion', NODE_ENV: 'development' })).toBeNull();
    });

    it('permite en producción un secreto propio', () => {
      expect(errorDe({ NODE_ENV: 'production' })).toBeNull();
    });
  });

  describe('JWT_EXPIRACION', () => {
    it.each(['8h', '30m', '7d', '45s', '3600', '2w'])('acepta %s', (valor) => {
      expect(errorDe({ JWT_EXPIRACION: valor })).toBeNull();
    });

    it.each(['mucho', '-1h', 'h', '8 horas', ''])('rechaza "%s"', (valor) => {
      expect(errorDe({ JWT_EXPIRACION: valor })).toContain('JWT_EXPIRACION: debe ser una duración');
    });
  });

  describe('superadministrador inicial', () => {
    const completo = { SUPERADMIN_EMAIL: 'admin@skolar.test', SUPERADMIN_CLAVE: 'Clave12345' };

    it('acepta correo y clave juntos', () => {
      expect(errorDe(completo)).toBeNull();
    });

    it('acepta que no se defina ninguno, incluso con valores vacíos', () => {
      expect(errorDe({})).toBeNull();
      expect(errorDe({ SUPERADMIN_EMAIL: '', SUPERADMIN_CLAVE: '' })).toBeNull();
    });

    it('exige la clave cuando sólo hay correo', () => {
      expect(errorDe({ SUPERADMIN_EMAIL: completo.SUPERADMIN_EMAIL })).toContain('SUPERADMIN_CLAVE');
      expect(errorDe({ ...completo, SUPERADMIN_CLAVE: '' })).toContain('SUPERADMIN_CLAVE');
    });

    it('exige el correo cuando sólo hay clave', () => {
      expect(errorDe({ SUPERADMIN_CLAVE: completo.SUPERADMIN_CLAVE })).toContain('SUPERADMIN_EMAIL');
      expect(errorDe({ ...completo, SUPERADMIN_EMAIL: '' })).toContain('SUPERADMIN_EMAIL');
    });

    it('rechaza un correo inválido', () => {
      expect(errorDe({ ...completo, SUPERADMIN_EMAIL: 'no-es-un-correo' })).toContain('SUPERADMIN_EMAIL');
    });

    it('rechaza una clave de menos de 8 caracteres', () => {
      expect(errorDe({ ...completo, SUPERADMIN_CLAVE: 'corta' })).toContain('SUPERADMIN_CLAVE');
    });
  });

  describe('RESEND_API_KEY', () => {
    it('puede quedar vacía: entonces los correos sólo se registran en el log', () => {
      expect(errorDe({ RESEND_API_KEY: '' })).toBeNull();
      expect(errorDe({ RESEND_API_KEY: 're_clave_de_prueba' })).toBeNull();
    });
  });

  describe('FRONTEND_URL', () => {
    it.each(['http://localhost:5173', 'https://skolar.ejemplo.com', 'https://skolar.ejemplo.com/app'])(
      'acepta %s',
      (valor) => {
        expect(errorDe({ FRONTEND_URL: valor })).toBeNull();
      },
    );

    it.each(['localhost:5173', 'skolar.ejemplo.com', 'ftp://skolar.ejemplo.com', ''])('rechaza "%s"', (valor) => {
      expect(errorDe({ FRONTEND_URL: valor })).toContain('FRONTEND_URL: debe ser una dirección completa');
    });
  });

  it('no repite el mismo mensaje cuando una variable incumple varias reglas', () => {
    const mensaje = errorDe({ PUERTO: 'abc' });

    expect(mensaje?.match(/PUERTO: /g)).toHaveLength(1);
  });

  describe.each(['LIMITE_LOGIN', 'LIMITE_RECUPERACION'])('%s', (variable) => {
    it.each(['1', '10', '100000'])('acepta %s', (valor) => {
      expect(errorDe({ [variable]: valor })).toBeNull();
    });

    it.each(['0', '-3', '2.5', 'muchos', '100001', ''])('rechaza "%s"', (valor) => {
      expect(errorDe({ [variable]: valor })).toContain(`${variable}: debe ser un número entero de intentos`);
    });
  });

  describe('sesiones renovables', () => {
    it.each([
      { SESION_DIAS: '1' },
      { SESION_DIAS: '90' },
      { COOKIE_SAMESITE: 'lax' },
      { COOKIE_SAMESITE: 'strict' },
      { COOKIE_SAMESITE: 'none' },
    ])('acepta %o', (entorno) => {
      expect(errorDe(entorno)).toBeNull();
    });

    it.each(['0', '91', '1.5', 'siete'])('rechaza SESION_DIAS="%s"', (valor) => {
      expect(errorDe({ SESION_DIAS: valor })).toContain('SESION_DIAS: ');
    });

    it('rechaza una política de cookie desconocida', () => {
      expect(errorDe({ COOKIE_SAMESITE: 'todo' })).toContain('COOKIE_SAMESITE: debe ser');
    });
  });

  describe('CORS_ORIGENES', () => {
    it.each([
      'https://skolar.ejemplo.com',
      'http://localhost:4173',
      'https://a.ejemplo.com, http://localhost:4173',
      '',
    ])('acepta "%s"', (valor) => {
      expect(errorDe({ CORS_ORIGENES: valor })).toBeNull();
    });

    it.each(['skolar.ejemplo.com', '*', 'https://a.ejemplo.com/ruta', 'https://a.ejemplo.com,', 'ftp://a.ejemplo.com'])(
      'rechaza "%s"',
      (valor) => {
        expect(errorDe({ CORS_ORIGENES: valor })).toContain('CORS_ORIGENES: debe listar orígenes completos');
      },
    );
  });

  it('informa todos los problemas a la vez, no sólo el primero', () => {
    const mensaje = errorDe({ PUERTO: 'abc', DB_PUERTO: '0', FRONTEND_URL: 'localhost' });

    expect(mensaje).toContain('Configuración de entorno inválida');
    expect(mensaje).toContain('PUERTO: ');
    expect(mensaje).toContain('DB_PUERTO: ');
    expect(mensaje).toContain('FRONTEND_URL: ');
  });
});
