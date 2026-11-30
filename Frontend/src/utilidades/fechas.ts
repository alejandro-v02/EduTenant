export const NOMBRES_MES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export interface FechaPartes {
  anio: number;
  mes: number;
  dia: number;
}

/** Parsea 'YYYY-MM-DD' sin pasar por Date (evita el corrimiento de un día por zona horaria). */
export function analizarISO(iso: string | null | undefined): FechaPartes | null {
  if (!iso) return null;
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!partes) return null;
  const anio = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  const esBisiesto = anio % 4 === 0 && (anio % 100 !== 0 || anio % 400 === 0);
  const diasPorMes = [31, esBisiesto ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (mes < 1 || mes > 12 || dia < 1 || dia > diasPorMes[mes - 1]) return null;
  return { anio, mes, dia };
}

export function aISO(anio: number, mes: number, dia: number): string {
  return `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

export function formatearFechaLarga(iso: string): string {
  const fecha = analizarISO(iso);
  if (!fecha) return '';
  return `${fecha.dia} de ${NOMBRES_MES[fecha.mes - 1]} de ${fecha.anio}`;
}

/**
 * Para fechas sin hora ('YYYY-MM-DD', o su ISO a medianoche UTC como las envía la API):
 * muestra el mismo día en cualquier zona horaria.
 */
export function formatearFechaCorta(fechaIso: string): string {
  const fecha = analizarISO(fechaIso.slice(0, 10));
  if (!fecha) return 'Fecha no disponible';
  return new Date(fecha.anio, fecha.mes - 1, fecha.dia).toLocaleDateString();
}

/** Fecha de hoy en horario local (no usar `new Date().toISOString()`, que es UTC y puede desfasarse un día). */
export function hoyISO(): string {
  const hoy = new Date();
  return aISO(hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate());
}

/** Para marcas de tiempo completas (fecha + hora), ej. "hace 5 min", "hace 3 h". */
export function formatearTiempoRelativo(fechaHoraIso: string): string {
  const marcaTiempo = new Date(fechaHoraIso).getTime();
  if (!Number.isFinite(marcaTiempo)) return 'Fecha no disponible';
  const segundos = Math.max(0, (Date.now() - marcaTiempo) / 1000);
  if (segundos < 60) return 'justo ahora';
  const minutos = Math.floor(segundos / 60);
  if (minutos < 60) return `hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  if (dias < 7) return `hace ${dias} d`;
  return new Date(fechaHoraIso).toLocaleDateString('es-CO');
}
