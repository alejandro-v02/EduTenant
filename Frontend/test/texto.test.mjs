import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizar } from '../src/utilidades/texto.ts';

test('normalizar pasa a minúsculas', () => {
  assert.equal(normalizar('Matemáticas AVANZADAS'), 'matematicas avanzadas');
});

test('normalizar quita tildes, diéresis y eñes', () => {
  assert.equal(normalizar('ÁÉÍÓÚ áéíóú'), 'aeiou aeiou');
  assert.equal(normalizar('Pingüino'), 'pinguino');
  assert.equal(normalizar('Ñandú'), 'nandu');
});

test('normalizar conserva espacios, dígitos y signos', () => {
  assert.equal(normalizar('Grado 10-B, sede Norte'), 'grado 10-b, sede norte');
});

test('normalizar acepta el texto vacío y es idempotente', () => {
  assert.equal(normalizar(''), '');
  assert.equal(normalizar(normalizar('Camión Rápido')), normalizar('Camión Rápido'));
});

test('una búsqueda sin tildes encuentra el texto con tildes', () => {
  assert.ok(normalizar('Institución Educativa Simón Bolívar').includes(normalizar('simon bolivar')));
});
