import { escaparHtml, html } from './html';

describe('escaparHtml', () => {
  it.each([
    ['&', '&amp;'],
    ['<', '&lt;'],
    ['>', '&gt;'],
    ['"', '&quot;'],
    ["'", '&#39;'],
  ])('convierte %s en %s', (original, esperado) => {
    expect(escaparHtml(original)).toBe(esperado);
  });

  it('neutraliza una etiqueta de script', () => {
    expect(escaparHtml('<script>alert("x")</script>')).toBe('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
  });

  it('no escapa dos veces el signo & de una entidad ya escrita por el usuario', () => {
    expect(escaparHtml('&lt;')).toBe('&amp;lt;');
  });

  it('deja intactos las tildes, la eñe y los signos de puntuación comunes', () => {
    expect(escaparHtml('Educación física: ¡Año 2026! (50%)')).toBe('Educación física: ¡Año 2026! (50%)');
  });

  it('acepta números', () => {
    expect(escaparHtml(2.5)).toBe('2.5');
  });
});

describe('html', () => {
  it('escapa cada valor interpolado', () => {
    const nombre = '<b>Ana</b>';

    expect(html`<p>Hola ${nombre}</p>`).toBe('<p>Hola &lt;b&gt;Ana&lt;/b&gt;</p>');
  });

  it('deja intacto el texto fijo de la plantilla', () => {
    expect(html`<p class="a">Texto & más</p>`).toBe('<p class="a">Texto & más</p>');
  });

  it('maneja varios valores, números y plantillas sin valores', () => {
    expect(html`${'a<'}-${3}-${'>b'}`).toBe('a&lt;-3-&gt;b');
    expect(html`sin valores`).toBe('sin valores');
  });
});
