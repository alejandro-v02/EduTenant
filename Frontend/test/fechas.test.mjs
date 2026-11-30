import assert from 'node:assert/strict';
import test from 'node:test';
import { analizarISO, formatearFechaCorta, formatearTiempoRelativo } from '../src/utilidades/fechas.ts';

test('analizarISO acepta fechas válidas y años bisiestos', () => {
  assert.deepEqual(analizarISO('2024-02-29'), { anio: 2024, mes: 2, dia: 29 });
  assert.deepEqual(analizarISO('2025-04-30'), { anio: 2025, mes: 4, dia: 30 });
});

test('analizarISO rechaza fechas imposibles o mal formadas', () => {
  assert.equal(analizarISO('2023-02-29'), null);
  assert.equal(analizarISO('2025-04-31'), null);
  assert.equal(analizarISO('2025-13-01'), null);
  assert.equal(analizarISO('2025--01'), null);
});

test('formatearTiempoRelativo informa marcas de tiempo inválidas', () => {
  assert.equal(formatearTiempoRelativo('no-es-una-fecha'), 'Fecha no disponible');
});

test('formatearFechaCorta no corre el día en zonas horarias al oeste de UTC', () => {
  process.env.TZ = 'America/Bogota';
  const esperada = new Date(2026, 10, 30).toLocaleDateString();
  assert.equal(formatearFechaCorta('2026-11-30'), esperada);
  assert.equal(formatearFechaCorta('2026-11-30T00:00:00.000Z'), esperada);
  assert.notEqual(new Date('2026-11-30T00:00:00.000Z').toLocaleDateString(), esperada);
});

test('formatearFechaCorta informa fechas inválidas', () => {
  assert.equal(formatearFechaCorta('no-es-una-fecha'), 'Fecha no disponible');
});
