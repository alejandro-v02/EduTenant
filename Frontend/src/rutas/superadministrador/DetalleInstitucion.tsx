import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, GraduationCap, Pencil, Power, Users } from 'lucide-react';
import { Alerta } from '../../componentes/moleculas/Alerta';
import { Badge } from '../../componentes/atomos/Badge';
import { Boton } from '../../componentes/atomos/Boton';
import { Input } from '../../componentes/atomos/Input';
import { CampoFormulario } from '../../componentes/moleculas/CampoFormulario';
import { Modal } from '../../componentes/organismos/Modal';
import { CampoDato } from '../../componentes/moleculas/CampoDato';
import { EstadoCargando } from '../../componentes/moleculas/EstadoCargando';
import { TarjetaEstadistica } from '../../componentes/moleculas/TarjetaEstadistica';
import { Tabla } from '../../componentes/organismos/Tabla';
import type { ColumnaTabla } from '../../componentes/organismos/Tabla';
import { Tarjeta } from '../../componentes/organismos/Tarjeta';
import { usePeticion } from '../../hooks/usePeticion';
import { extraerMensajeError } from '../../servicios/clienteApi';
import {
  actualizarInstitucion,
  cambiarEstadoInstitucion,
  obtenerInstitucionPorId,
} from '../../servicios/serviciosInstituciones';
import { notificar } from '../../utilidades/notificaciones';
import { ETIQUETAS_TIPO_DOCUMENTO, nombreCompleto } from '../../utilidades/formatoUsuario';
import type { Institucion, Usuario } from '../../tipos/tipos';

const columnasCoordinadores: ColumnaTabla<Usuario>[] = [
  { encabezado: 'Nombre', render: (u) => nombreCompleto(u) },
  {
    encabezado: 'Documento',
    render: (u) =>
      u.numeroDocumento
        ? `${u.tipoDocumento ? ETIQUETAS_TIPO_DOCUMENTO[u.tipoDocumento] : ''} ${u.numeroDocumento}`
        : '—',
  },
  { encabezado: 'Email', render: (u) => u.email },
  { encabezado: 'Teléfono', render: (u) => u.telefono ?? '—' },
  { encabezado: 'Municipio', render: (u) => u.municipio ?? '—' },
];

interface ModalEditarInstitucionProps {
  institucion: Institucion;
  onCerrar: () => void;
  onGuardada: () => void;
}

function ModalEditarInstitucion({ institucion, onCerrar, onGuardada }: ModalEditarInstitucionProps) {
  const [valores, setValores] = useState({
    nombre: institucion.nombre,
    plan: institucion.plan,
    telefono: institucion.telefono ?? '',
    email: institucion.email ?? '',
    direccion: institucion.direccion ?? '',
  });
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function manejarEnvio(evento: FormEvent) {
    evento.preventDefault();
    setError(null);
    if (valores.nombre.trim().length < 2 || valores.plan.trim().length < 2) {
      setError('El nombre y el plan requieren al menos 2 caracteres.');
      return;
    }

    setEnviando(true);
    try {
      await actualizarInstitucion(institucion.id, {
        nombre: valores.nombre.trim(),
        plan: valores.plan.trim(),
        ...(valores.telefono.trim().length >= 7 && { telefono: valores.telefono.trim() }),
        ...(valores.email.trim() && { email: valores.email.trim() }),
        ...(valores.direccion.trim().length >= 5 && { direccion: valores.direccion.trim() }),
      });
      notificar('exito', 'Institución actualizada correctamente.');
      onGuardada();
    } catch (err) {
      setError(extraerMensajeError(err, 'No se pudo actualizar la institución.'));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Modal titulo={`Editar ${institucion.nombre}`} onCerrar={onCerrar}>
      <form className="formulario" onSubmit={manejarEnvio}>
        {error && <Alerta tipo="error" mensaje={error} />}
        <CampoFormulario etiqueta="Nombre">
          <Input
            value={valores.nombre}
            onChange={(e) => setValores((v) => ({ ...v, nombre: e.target.value }))}
            required
          />
        </CampoFormulario>
        <CampoFormulario etiqueta="Plan">
          <Input value={valores.plan} onChange={(e) => setValores((v) => ({ ...v, plan: e.target.value }))} required />
        </CampoFormulario>
        <CampoFormulario etiqueta="Teléfono">
          <Input value={valores.telefono} onChange={(e) => setValores((v) => ({ ...v, telefono: e.target.value }))} />
        </CampoFormulario>
        <CampoFormulario etiqueta="Email de contacto">
          <Input
            type="email"
            value={valores.email}
            onChange={(e) => setValores((v) => ({ ...v, email: e.target.value }))}
          />
        </CampoFormulario>
        <CampoFormulario etiqueta="Dirección">
          <Input value={valores.direccion} onChange={(e) => setValores((v) => ({ ...v, direccion: e.target.value }))} />
        </CampoFormulario>
        <div className="formulario__acciones">
          <Boton type="button" variante="secundario" onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton type="submit" cargando={enviando}>
            Guardar cambios
          </Boton>
        </div>
      </form>
    </Modal>
  );
}

export default function DetalleInstitucion() {
  const { id = '' } = useParams();
  const { datos, cargando, error, recargar } = usePeticion(() => obtenerInstitucionPorId(id), [id]);
  const [editando, setEditando] = useState(false);
  const [cambiandoEstado, setCambiandoEstado] = useState(false);

  if (cargando) {
    return <EstadoCargando />;
  }

  if (error || !datos) {
    return <p className="texto-error">{error ?? 'No se pudo cargar la institución.'}</p>;
  }

  async function alternarEstado(institucion: Institucion) {
    const desactivar = institucion.activo;
    if (
      desactivar &&
      !confirm(
        `¿Desactivar ${institucion.nombre}? Nadie de esta institución podrá iniciar sesión mientras esté inactiva.`,
      )
    ) {
      return;
    }
    setCambiandoEstado(true);
    try {
      await cambiarEstadoInstitucion(institucion.id, !desactivar);
      notificar('exito', desactivar ? 'Institución desactivada.' : 'Institución activada.');
      recargar();
    } catch (err) {
      notificar('error', extraerMensajeError(err, 'No se pudo cambiar el estado de la institución.'));
    } finally {
      setCambiandoEstado(false);
    }
  }

  const { institucion, coordinadores, totalProfesores, totalEstudiantes, totalCursos } = datos;

  return (
    <div className="panel">
      <div className="cabecera-detalle">
        <Link to="/superadministrador/instituciones" className="enlace-volver">
          <ArrowLeft size={15} />
          Volver a instituciones
        </Link>
      </div>

      <Tarjeta
        titulo={institucion.nombre}
        acciones={
          <div className="acciones-fila">
            <Badge tono={institucion.activo ? 'exito' : 'neutro'}>{institucion.activo ? 'Activa' : 'Inactiva'}</Badge>
            <Badge tono="neutro">{institucion.plan}</Badge>
            <Boton variante="secundario" onClick={() => setEditando(true)}>
              <Pencil size={14} />
              Editar
            </Boton>
            <Boton variante="secundario" cargando={cambiandoEstado} onClick={() => alternarEstado(institucion)}>
              <Power size={14} />
              {institucion.activo ? 'Desactivar' : 'Activar'}
            </Boton>
          </div>
        }
      >
        <div className="grilla-datos">
          <CampoDato etiqueta="Slug" valor={institucion.slug} />
          <CampoDato etiqueta="Departamento" valor={institucion.departamento} />
          <CampoDato etiqueta="Municipio" valor={institucion.municipio} />
          <CampoDato etiqueta="Teléfono" valor={institucion.telefono} />
          <CampoDato etiqueta="Email de contacto" valor={institucion.email} />
          <CampoDato etiqueta="Dirección" valor={institucion.direccion} />
          <CampoDato
            etiqueta="Creada el"
            valor={institucion.creadoEn ? new Date(institucion.creadoEn).toLocaleDateString() : null}
          />
        </div>
        {institucion.descripcion && (
          <div className="campo-dato">
            <span className="campo-dato__etiqueta">Descripción</span>
            <span className="campo-dato__valor">{institucion.descripcion}</span>
          </div>
        )}
      </Tarjeta>

      {editando && (
        <ModalEditarInstitucion
          institucion={institucion}
          onCerrar={() => setEditando(false)}
          onGuardada={() => {
            setEditando(false);
            recargar();
          }}
        />
      )}

      <div className="grid-estadisticas">
        <TarjetaEstadistica etiqueta="Coordinadores" valor={coordinadores.length} icono={Users} />
        <TarjetaEstadistica etiqueta="Profesores" valor={totalProfesores} icono={Users} />
        <TarjetaEstadistica etiqueta="Estudiantes" valor={totalEstudiantes} icono={GraduationCap} />
        <TarjetaEstadistica etiqueta="Cursos" valor={totalCursos} icono={BookOpen} />
      </div>

      <Tarjeta titulo="Coordinadores">
        <Tabla
          columnas={columnasCoordinadores}
          datos={coordinadores}
          claveFila={(u) => u.id}
          mensajeVacio="Esta institución aún no tiene coordinadores registrados."
        />
      </Tarjeta>
    </div>
  );
}
