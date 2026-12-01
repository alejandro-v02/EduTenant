import { ForbiddenException } from '@nestjs/common';
import { crearContexto } from '../../pruebas/contexto';
import { RolUsuario } from '../tipos/rol.enum';
import { InstitucionGuard } from './institucion.guard';

describe('InstitucionGuard', () => {
  const guard = new InstitucionGuard();
  const contexto = (rol: RolUsuario, institucionId: string | null) =>
    crearContexto({ id: 'usuario-1', institucionId, rol });

  const rolesDeInstitucion = [RolUsuario.COORDINADOR, RolUsuario.PROFESOR, RolUsuario.ESTUDIANTE];

  it.each(rolesDeInstitucion)('deja pasar a un %s con institución', (rol) => {
    expect(guard.canActivate(contexto(rol, 'institucion-1'))).toBe(true);
  });

  it.each(rolesDeInstitucion)('rechaza a un %s sin institución', (rol) => {
    expect(() => guard.canActivate(contexto(rol, null))).toThrow(ForbiddenException);
  });

  it('no exige institución al superadministrador', () => {
    expect(guard.canActivate(contexto(RolUsuario.SUPERADMINISTRADOR, null))).toBe(true);
  });

  it('rechaza una petición sin usuario', () => {
    expect(() => guard.canActivate(crearContexto())).toThrow(ForbiddenException);
  });
});
