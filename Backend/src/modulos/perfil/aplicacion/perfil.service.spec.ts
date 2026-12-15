import { BadRequestException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { crearDoble } from '../../../pruebas/dobles';
import { crearUsuario } from '../../../pruebas/fabricas';
import { EmisorDeTokens } from '../../autenticacion/aplicacion/emisor-tokens';
import { UsuarioRepositorio } from '../../usuarios/dominio/usuario.repositorio';
import { PerfilService } from './perfil.service';

const HASH = bcrypt.hashSync('Actual12345', 4);

describe('PerfilService.cambiarClave', () => {
  let usuarios: jest.Mocked<UsuarioRepositorio>;
  let emisor: jest.Mocked<EmisorDeTokens>;
  let servicio: PerfilService;

  beforeEach(() => {
    usuarios = crearDoble<UsuarioRepositorio>('buscarPorId', 'actualizarPasswordHash');
    emisor = crearDoble<EmisorDeTokens>('emitir');
    servicio = new PerfilService(usuarios, emisor);
  });

  it('responde 400 (no 401) si la contraseña actual no es correcta, sin cambiar nada', async () => {
    usuarios.buscarPorId.mockResolvedValue(crearUsuario({ passwordHash: HASH }));

    await expect(servicio.cambiarClave('usuario-1', 'mala', 'Nueva12345')).rejects.toThrow(BadRequestException);
    expect(usuarios.actualizarPasswordHash).not.toHaveBeenCalled();
    expect(emisor.emitir).not.toHaveBeenCalled();
  });

  it('guarda la nueva y firma el token con la versión de sesión ya actualizada', async () => {
    usuarios.buscarPorId
      .mockResolvedValueOnce(crearUsuario({ passwordHash: HASH, versionSesion: 1 }))
      .mockResolvedValueOnce(crearUsuario({ versionSesion: 2 }));
    emisor.emitir.mockResolvedValue('token-nuevo');

    await expect(servicio.cambiarClave('usuario-1', 'Actual12345', 'Nueva12345')).resolves.toEqual({
      tokenAcceso: 'token-nuevo',
    });

    const [, hash] = usuarios.actualizarPasswordHash.mock.calls[0];
    await expect(bcrypt.compare('Nueva12345', hash)).resolves.toBe(true);
    expect(emisor.emitir).toHaveBeenCalledWith(expect.objectContaining({ versionSesion: 2 }));
  });

  it('falla si el usuario no existe', async () => {
    usuarios.buscarPorId.mockResolvedValue(null);

    await expect(servicio.cambiarClave('x', 'a', 'Nueva12345')).rejects.toThrow(NotFoundException);
  });
});
