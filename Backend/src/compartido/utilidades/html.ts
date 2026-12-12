const REEMPLAZOS: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Convierte un texto en HTML inofensivo: lo que escriba un usuario se muestra, nunca se interpreta. */
export function escaparHtml(texto: string | number): string {
  return String(texto).replace(/[&<>"']/g, (caracter) => REEMPLAZOS[caracter]);
}

/**
 * Plantilla de HTML que escapa cada valor interpolado y deja intacto el texto fijo:
 * html`<p>Hola ${nombre}</p>`. Así un dato de usuario no puede inyectar etiquetas por descuido.
 */
export function html(partes: TemplateStringsArray, ...valores: (string | number)[]): string {
  return partes.reduce((resultado, parte, indice) => resultado + escaparHtml(valores[indice - 1]) + parte);
}
