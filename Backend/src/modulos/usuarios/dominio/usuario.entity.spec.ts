import { RolUsuario } from '../../../compartido/tipos/rol.enum';
import { crearUsuario, DATOS_PERFIL_COMPLETO } from '../../../pruebas/fabricas';
import { aUsuarioParaDocente, aUsuarioPublico } from './usuario.entity';

describe('Usuario', () => {
  it('arma el nombre completo con o sin apellido', () => {
    expect(crearUsuario().nombreCompleto()).toBe('Ana');
    expect(crearUsuario({ apellido: 'Gómez' }).nombreCompleto()).toBe('Ana Gómez');
  });

  it('reconoce al superadministrador', () => {
    expect(crearUsuario({ rol: RolUsuario.SUPERADMINISTRADOR }).esSuperadministrador()).toBe(true);
    expect(crearUsuario({ rol: RolUsuario.COORDINADOR }).esSuperadministrador()).toBe(false);
  });

  it('sólo pertenece a su propia institución', () => {
    const usuario = crearUsuario({ institucionId: 'institucion-1' });

    expect(usuario.perteneceAInstitucion('institucion-1')).toBe(true);
    expect(usuario.perteneceAInstitucion('institucion-2')).toBe(false);
  });

  it('nunca expone el hash de la contraseña', () => {
    const usuario = crearUsuario(DATOS_PERFIL_COMPLETO);

    expect(aUsuarioPublico(usuario)).not.toHaveProperty('passwordHash');
    expect(aUsuarioParaDocente(usuario)).not.toHaveProperty('passwordHash');
  });

  it('oculta los datos personales en la vista para profesores', () => {
    const vista = aUsuarioParaDocente(crearUsuario(DATOS_PERFIL_COMPLETO));

    expect(vista).toMatchObject({ nombre: 'Ana', apellido: 'Gómez', email: 'ana@prueba.test' });
    expect(vista).toMatchObject({
      tipoDocumento: null,
      numeroDocumento: null,
      telefono: null,
      direccion: null,
      departamento: null,
      municipio: null,
      fechaNacimiento: null,
    });
  });
});
