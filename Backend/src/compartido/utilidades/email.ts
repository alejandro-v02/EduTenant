/** Forma canónica de un correo: así se guarda y así se compara. */
export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase();
}
