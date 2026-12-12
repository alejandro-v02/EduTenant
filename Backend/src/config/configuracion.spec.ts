import { origenesPermitidos } from './configuracion';

describe('origenesPermitidos', () => {
  it('por defecto autoriza sólo al frontend de desarrollo', () => {
    expect(origenesPermitidos({})).toEqual(['http://localhost:5173']);
  });

  it('usa el origen de FRONTEND_URL, sin la ruta', () => {
    expect(origenesPermitidos({ FRONTEND_URL: 'https://skolar.ejemplo.com/app/' })).toEqual([
      'https://skolar.ejemplo.com',
    ]);
  });

  it('suma los orígenes de CORS_ORIGENES, ignorando espacios y entradas vacías', () => {
    const entorno = {
      FRONTEND_URL: 'https://skolar.ejemplo.com',
      CORS_ORIGENES: ' http://localhost:4173 , ,https://admin.ejemplo.com',
    };

    expect(origenesPermitidos(entorno)).toEqual([
      'https://skolar.ejemplo.com',
      'http://localhost:4173',
      'https://admin.ejemplo.com',
    ]);
  });

  it('no repite orígenes', () => {
    const entorno = { FRONTEND_URL: 'http://localhost:5173', CORS_ORIGENES: 'http://localhost:5173' };

    expect(origenesPermitidos(entorno)).toEqual(['http://localhost:5173']);
  });
});
