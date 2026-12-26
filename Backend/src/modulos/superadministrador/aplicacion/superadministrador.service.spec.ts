import { ConflictException, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { RolUsuario } from '../../../compartido/tipos/rol.enum';
import { TipoDocumento } from '../../../compartido/tipos/tipo-documento.enum';
import { crearDoble } from '../../../pruebas/dobles';
import { crearUsuario } from '../../../pruebas/fabricas';
import { CursoRepositorio } from '../../cursos/dominio/curso.repositorio';
import { InstitucionRepositorio } from '../../instituciones/dominio/institucion.repositorio';
import { UsuarioRepositorio } from '../../usuarios/dominio/usuario.repositorio';
import { TransaccionDeAlta } from '../dominio/alta-institucion.transaccion';
import { SuperadministradorService } from './superadministrador.service';

const DATOS = {
  nombreInstitucion: 'Colegio Uno',
  slug: 'colegio-uno',
  direccionInstitucion: 'Calle 1 # 2-3',
  telefonoInstitucion: '3000000000',
  emailInstitucion: 'info@uno.test',
  departamentoInstitucion: 'Antioquia',
  municipioInstitucion: 'Medellín',
  nombreCoordinador: 'Cora',
  apellidoCoordinador: 'Pérez',
  tipoDocumentoCoordinador: TipoDocumento.CEDULA_CIUDADANIA,
  numeroDocumentoCoordinador: '1000000001',
  telefonoCoordinador: '3000000001',
  direccionCoordinador: 'Calle 4 # 5-6',
  departamentoCoordinador: 'Antioquia',
  municipioCoordinador: 'Medellín',
  emailCoordinador: 'cora@uno.test',
  claveCoordinador: 'Clave12345',
};

describe('SuperadministradorService', () => {
  let instituciones: jest.Mocked<InstitucionRepositorio>;
  let usuarios: jest.Mocked<UsuarioRepositorio>;
  let cursos: jest.Mocked<CursoRepositorio>;
  let enTransaccion: { instituciones: jest.Mocked<InstitucionRepositorio>; usuarios: jest.Mocked<UsuarioRepositorio> };
  let transaccion: TransaccionDeAlta;
  let ejecuciones: number;
  let servicio: SuperadministradorService;

  beforeEach(() => {
    instituciones = crearDoble<InstitucionRepositorio>(
      'crear',
      'buscarPorSlug',
      'buscarPorId',
      'listarTodas',
      'actualizar',
    );
    usuarios = crearDoble<UsuarioRepositorio>(
      'crear',
      'buscarPorEmail',
      'buscarPorNumeroDocumento',
      'listarPorInstitucionYRol',
    );
    cursos = crearDoble<CursoRepositorio>('listarPorInstitucion');
    enTransaccion = {
      instituciones: crearDoble<InstitucionRepositorio>('crear'),
      usuarios: crearDoble<UsuarioRepositorio>('crear'),
    };
    ejecuciones = 0;
    transaccion = {
      ejecutar: (trabajo) => {
        ejecuciones++;
        return trabajo(enTransaccion);
      },
    };
    servicio = new SuperadministradorService(instituciones, usuarios, cursos, transaccion);

    enTransaccion.instituciones.crear.mockResolvedValue({ id: 'institucion-9' } as never);
    enTransaccion.usuarios.crear.mockResolvedValue(crearUsuario({ rol: RolUsuario.COORDINADOR }));
  });

  describe('crearInstitucionConCoordinador', () => {
    it('crea ambos dentro de la misma transacción, sin escribir fuera de ella', async () => {
      await servicio.crearInstitucionConCoordinador(DATOS);

      expect(ejecuciones).toBe(1);
      expect(enTransaccion.instituciones.crear).toHaveBeenCalledWith(
        expect.objectContaining({ slug: 'colegio-uno', plan: 'basico', descripcion: null }),
      );
      expect(enTransaccion.usuarios.crear).toHaveBeenCalledWith(
        expect.objectContaining({ institucionId: 'institucion-9', rol: RolUsuario.COORDINADOR }),
      );
      expect(instituciones.crear).not.toHaveBeenCalled();
      expect(usuarios.crear).not.toHaveBeenCalled();
    });

    it('guarda la contraseña cifrada y nunca la devuelve', async () => {
      const resultado = await servicio.crearInstitucionConCoordinador(DATOS);

      const { passwordHash } = enTransaccion.usuarios.crear.mock.calls[0][0];
      await expect(bcrypt.compare('Clave12345', passwordHash)).resolves.toBe(true);
      expect(resultado.coordinador).not.toHaveProperty('passwordHash');
    });

    it.each([
      ['el slug ya existe', () => instituciones.buscarPorSlug.mockResolvedValue({ id: 'x' } as never)],
      ['el correo ya existe', () => usuarios.buscarPorEmail.mockResolvedValue(crearUsuario())],
      ['el documento ya existe', () => usuarios.buscarPorNumeroDocumento.mockResolvedValue(crearUsuario())],
    ])('rechaza el alta sin abrir la transacción cuando %s', async (_caso, preparar) => {
      preparar();

      await expect(servicio.crearInstitucionConCoordinador(DATOS)).rejects.toThrow(ConflictException);
      expect(ejecuciones).toBe(0);
    });

    it('propaga el fallo del coordinador para que la transacción se revierta', async () => {
      enTransaccion.usuarios.crear.mockRejectedValue(new ConflictException('correo repetido'));

      await expect(servicio.crearInstitucionConCoordinador(DATOS)).rejects.toThrow('correo repetido');
    });
  });

  describe('actualizarInstitucion y cambiarEstadoInstitucion', () => {
    it('editan una institución existente', async () => {
      instituciones.buscarPorId.mockResolvedValue({ id: 'i-1' } as never);
      instituciones.actualizar.mockResolvedValue({ id: 'i-1', plan: 'pro' } as never);

      await expect(servicio.actualizarInstitucion('i-1', { plan: 'pro' })).resolves.toMatchObject({ plan: 'pro' });
      expect(instituciones.actualizar).toHaveBeenCalledWith('i-1', { plan: 'pro' });
    });

    it.each([true, false])('ponen activo=%s', async (activo) => {
      instituciones.buscarPorId.mockResolvedValue({ id: 'i-1' } as never);
      instituciones.actualizar.mockResolvedValue({ id: 'i-1', activo } as never);

      await servicio.cambiarEstadoInstitucion('i-1', activo);

      expect(instituciones.actualizar).toHaveBeenCalledWith('i-1', { activo });
    });

    it('responden que no existe sin escribir nada', async () => {
      instituciones.buscarPorId.mockResolvedValue(null);

      await expect(servicio.actualizarInstitucion('x', { plan: 'pro' })).rejects.toThrow(NotFoundException);
      await expect(servicio.cambiarEstadoInstitucion('x', false)).rejects.toThrow(NotFoundException);
      expect(instituciones.actualizar).not.toHaveBeenCalled();
    });
  });

  describe('obtenerInstitucion', () => {
    it('responde que no existe', async () => {
      instituciones.buscarPorId.mockResolvedValue(null);

      await expect(servicio.obtenerInstitucion('x')).rejects.toThrow(NotFoundException);
    });

    it('resume la institución con sus coordinadores y totales', async () => {
      instituciones.buscarPorId.mockResolvedValue({ id: 'institucion-1' } as never);
      usuarios.listarPorInstitucionYRol.mockImplementation(async (_id, rol) =>
        rol === RolUsuario.ESTUDIANTE ? [crearUsuario(), crearUsuario()] : [crearUsuario({ rol })],
      );
      cursos.listarPorInstitucion.mockResolvedValue([]);

      const resumen = await servicio.obtenerInstitucion('institucion-1');

      expect(resumen).toMatchObject({ totalProfesores: 1, totalEstudiantes: 2, totalCursos: 0 });
      expect(resumen.coordinadores[0]).not.toHaveProperty('passwordHash');
    });
  });
});
