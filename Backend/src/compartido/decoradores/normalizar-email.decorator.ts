import { Transform } from 'class-transformer';
import { normalizarEmail } from '../utilidades/email';

/** Normaliza el correo recibido en un DTO antes de validarlo. */
export const NormalizarEmail = () =>
  Transform(({ value }) => (typeof value === 'string' ? normalizarEmail(value) : value));
