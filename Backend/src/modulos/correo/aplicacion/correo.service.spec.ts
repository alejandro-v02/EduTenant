import { ConfigService } from '@nestjs/config';
import { UMBRAL_NOTA_BAJA } from '../../../compartido/tipos/umbrales';
import { CorreoService } from './correo.service';

const CONFIGURACION: Record<string, string> = {
  'correo.apiKey': 're_clave_de_prueba',
  'correo.remitente': 'Skolar <no-responder@skolar.test>',
  'correo.urlFrontend': 'https://skolar.test',
};

interface CorreoEnviado {
  from: string;
  to: string;
  subject: string;
  html: string;
}

describe('CorreoService', () => {
  let enviados: CorreoEnviado[];
  let servicio: CorreoService;

  beforeEach(() => {
    enviados = [];
    const configuracion = { get: (clave: string) => CONFIGURACION[clave] } as unknown as ConfigService;
    servicio = new CorreoService(configuracion);
    // Sustituye el cliente real de Resend: nada sale a la red.
    (servicio as unknown as { resend: unknown }).resend = {
      emails: {
        send: async (correo: CorreoEnviado) => {
          enviados.push(correo);
          return { data: { id: '1' }, error: null };
        },
      },
    };
  });

  describe('contenido de usuario en el HTML', () => {
    const SCRIPT = '<script>alert(1)</script>';

    it('escapa el nombre en el correo de recuperación', async () => {
      await servicio.enviarRecuperacionClave('ana@prueba.test', SCRIPT, 'token');

      expect(enviados[0].html).not.toContain('<script>');
      expect(enviados[0].html).toContain('Hola &lt;script&gt;alert(1)&lt;/script&gt;,');
    });

    it('escapa el nombre, el curso y la fecha en el aviso de inasistencia', async () => {
      await servicio.enviarAvisoInasistencia('ana@prueba.test', SCRIPT, 'Ciencias <i>"A"</i>', '30/11/2026');

      expect(enviados[0].html).not.toMatch(/<script>|<i>/);
      expect(enviados[0].html).toContain('<strong>Ciencias &lt;i&gt;&quot;A&quot;&lt;/i&gt;</strong>');
    });

    it('escapa la descripción en el aviso de nota baja', async () => {
      await servicio.enviarAvisoNotaBaja(
        'ana@prueba.test',
        'Ana',
        'Química',
        UMBRAL_NOTA_BAJA - 1,
        '<img src=x onerror=alert(1)>',
      );

      expect(enviados[0].html).not.toContain('<img');
      expect(enviados[0].html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    });

    it('escapa el título en el aviso de material nuevo', async () => {
      await servicio.enviarAvisoMaterialNuevo('ana@prueba.test', 'Ana', 'Historia', `Guía "1" & <b>2</b>`);

      expect(enviados[0].html).toContain('<strong>Guía &quot;1&quot; &amp; &lt;b&gt;2&lt;/b&gt;</strong>');
    });

    it('muestra los apóstrofos y las tildes sin deformarlos', async () => {
      await servicio.enviarAvisoMaterialNuevo('ana@prueba.test', "Íñigo O'Brien", 'Educación física', 'Guía 1');

      expect(enviados[0].html).toContain('Hola Íñigo O&#39;Brien,');
      expect(enviados[0].html).toContain('<strong>Educación física</strong>');
    });
  });

  describe('enlace de recuperación', () => {
    it('lleva el token dentro de la dirección del frontend', async () => {
      await servicio.enviarRecuperacionClave('ana@prueba.test', 'Ana', 'abc123');

      expect(enviados[0].html).toContain('href="https://skolar.test/restablecer-clave?token=abc123"');
    });

    it('codifica el token para que no pueda salirse del atributo ni añadir parámetros', async () => {
      await servicio.enviarRecuperacionClave('ana@prueba.test', 'Ana', 'a&b"><x');

      const [, enlace] = /href="([^"]*)"/.exec(enviados[0].html) ?? [];
      expect(enlace).toBe('https://skolar.test/restablecer-clave?token=a%26b%22%3E%3Cx');
    });
  });

  describe('asunto', () => {
    it('no admite saltos de línea que permitan inyectar otras cabeceras', async () => {
      await servicio.enviarAvisoMaterialNuevo('ana@prueba.test', 'Ana', 'Historia\r\nBcc: espia@malo.test', 'Guía');

      expect(enviados[0].subject).toBe('Nuevo material publicado en Historia Bcc: espia@malo.test');
      expect(enviados[0].subject).not.toMatch(/[\r\n]/);
    });

    it('conserva el texto normal tal como está', async () => {
      await servicio.enviarAvisoInasistencia('ana@prueba.test', 'Ana', 'Matemáticas', '30/11/2026');

      expect(enviados[0]).toMatchObject({
        from: 'Skolar <no-responder@skolar.test>',
        to: 'ana@prueba.test',
        subject: 'Inasistencia registrada en Matemáticas',
      });
    });
  });

  it('no envía el aviso de nota baja cuando la nota alcanza el mínimo', async () => {
    await servicio.enviarAvisoNotaBaja('ana@prueba.test', 'Ana', 'Química', UMBRAL_NOTA_BAJA, 'Taller');

    expect(enviados).toHaveLength(0);
  });
});
