import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { crearContexto } from '../../pruebas/contexto';
import { Roles } from '../decoradores/roles.decorator';
import { RolUsuario } from '../tipos/rol.enum';
import { UsuarioAutenticado } from '../tipos/usuario-autenticado.interface';
import { RolesGuard } from './roles.guard';

const usuario = (rol: RolUsuario): UsuarioAutenticado => ({ id: 'usuario-1', institucionId: 'institucion-1', rol });

@Roles(RolUsuario.COORDINADOR)
class ControladorDeCoordinador {
  sinRolesPropios(): void {}

  @Roles(RolUsuario.PROFESOR, RolUsuario.ESTUDIANTE)
  conRolesPropios(): void {}
}

describe('RolesGuard', () => {
  const guard = new RolesGuard(new Reflector());
  const { sinRolesPropios, conRolesPropios } = ControladorDeCoordinador.prototype;

  it('deja pasar cuando la ruta no declara roles', () => {
    expect(guard.canActivate(crearContexto(usuario(RolUsuario.ESTUDIANTE)))).toBe(true);
  });

  it('aplica los roles declarados en el controlador', () => {
    const intentar = (rol: RolUsuario) =>
      guard.canActivate(crearContexto(usuario(rol), sinRolesPropios, ControladorDeCoordinador));

    expect(intentar(RolUsuario.COORDINADOR)).toBe(true);
    expect(() => intentar(RolUsuario.PROFESOR)).toThrow(ForbiddenException);
  });

  it('los roles de la ruta reemplazan a los del controlador', () => {
    const intentar = (rol: RolUsuario) =>
      guard.canActivate(crearContexto(usuario(rol), conRolesPropios, ControladorDeCoordinador));

    expect(intentar(RolUsuario.PROFESOR)).toBe(true);
    expect(intentar(RolUsuario.ESTUDIANTE)).toBe(true);
    expect(() => intentar(RolUsuario.COORDINADOR)).toThrow(ForbiddenException);
  });

  it('el superadministrador no hereda permisos que no se le declaren', () => {
    const contexto = crearContexto(usuario(RolUsuario.SUPERADMINISTRADOR), sinRolesPropios, ControladorDeCoordinador);

    expect(() => guard.canActivate(contexto)).toThrow(ForbiddenException);
  });

  it('rechaza una petición sin usuario en una ruta con roles', () => {
    const contexto = crearContexto(undefined, sinRolesPropios, ControladorDeCoordinador);

    expect(() => guard.canActivate(contexto)).toThrow(ForbiddenException);
  });
});
