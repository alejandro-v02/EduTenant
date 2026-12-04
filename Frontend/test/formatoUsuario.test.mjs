import assert from 'node:assert/strict';
import test from 'node:test';
import { ETIQUETAS_TIPO_DOCUMENTO, nombreCompleto, perfilEstaCompleto } from '../src/utilidades/formatoUsuario.ts';

const perfilCompleto = {
  nombre: 'Ana',
  apellido: 'Gómez',
  tipoDocumento: 'cedula_ciudadania',
  numeroDocumento: '1000000001',
  telefono: '3000000000',
  direccion: 'Calle 1 # 2-3',
  departamento: 'Antioquia',
  municipio: 'Medellín',
  fechaNacimiento: null,
};

test('hay una etiqueta legible para cada tipo de documento', () => {
  assert.deepEqual(Object.keys(ETIQUETAS_TIPO_DOCUMENTO).sort(), [
    'cedula_ciudadania',
    'cedula_extranjeria',
    'pasaporte',
    'tarjeta_identidad',
  ]);
  assert.equal(ETIQUETAS_TIPO_DOCUMENTO.cedula_ciudadania, 'Cédula de ciudadanía');
  assert.equal(ETIQUETAS_TIPO_DOCUMENTO.pasaporte, 'Pasaporte');
});

test('nombreCompleto une nombre y apellido', () => {
  assert.equal(nombreCompleto({ nombre: 'Ana', apellido: 'Gómez' }), 'Ana Gómez');
});

test('nombreCompleto usa sólo el nombre cuando no hay apellido', () => {
  assert.equal(nombreCompleto({ nombre: 'Ana', apellido: null }), 'Ana');
  assert.equal(nombreCompleto({ nombre: 'Ana', apellido: '' }), 'Ana');
});

test('perfilEstaCompleto acepta un perfil con todos los datos', () => {
  assert.equal(perfilEstaCompleto(perfilCompleto), true);
});

test('perfilEstaCompleto no exige la fecha de nacimiento', () => {
  assert.equal(perfilEstaCompleto({ ...perfilCompleto, fechaNacimiento: null }), true);
});

for (const campo of [
  'apellido',
  'tipoDocumento',
  'numeroDocumento',
  'telefono',
  'direccion',
  'departamento',
  'municipio',
]) {
  test(`perfilEstaCompleto rechaza un perfil sin ${campo}`, () => {
    assert.equal(perfilEstaCompleto({ ...perfilCompleto, [campo]: null }), false);
    assert.equal(perfilEstaCompleto({ ...perfilCompleto, [campo]: '' }), false);
  });
}
