import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import { UMBRAL_NOTA_BAJA } from '../../../compartido/tipos/umbrales';
import { html } from '../../../compartido/utilidades/html';

@Injectable()
export class CorreoService {
  private readonly logger = new Logger(CorreoService.name);
  private readonly resend: Resend | null;
  private readonly remitente: string;
  private readonly urlFrontend: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('correo.apiKey');
    this.resend = apiKey ? new Resend(apiKey) : null;
    this.remitente = this.configService.get<string>('correo.remitente')!;
    this.urlFrontend = this.configService.get<string>('correo.urlFrontend')!;
  }

  async enviarRecuperacionClave(destinatario: string, nombre: string, token: string): Promise<void> {
    const enlace = `${this.urlFrontend}/restablecer-clave?token=${encodeURIComponent(token)}`;
    await this.enviar(
      destinatario,
      'Recupera tu contraseña de Skolar',
      html`
        <p>Hola ${nombre},</p>
        <p>Recibimos una solicitud para restablecer tu contraseña en Skolar.</p>
        <p><a href="${enlace}">Haz clic aquí para elegir una nueva contraseña</a></p>
        <p>Este enlace vence en 30 minutos. Si tú no solicitaste esto, puedes ignorar este correo.</p>
      `,
    );
  }

  async enviarAvisoInasistencia(destinatario: string, nombre: string, curso: string, fecha: string): Promise<void> {
    await this.enviar(
      destinatario,
      `Inasistencia registrada en ${curso}`,
      html`
        <p>Hola ${nombre},</p>
        <p>Se registró una inasistencia tuya en <strong>${curso}</strong> el día ${fecha}.</p>
        <p>Si crees que esto es un error, comunícate con tu profesor o coordinador.</p>
      `,
    );
  }

  /** Sólo se envía si la nota está por debajo de {@link UMBRAL_NOTA_BAJA} (sobre 10). */
  async enviarAvisoNotaBaja(
    destinatario: string,
    nombre: string,
    curso: string,
    valor: number,
    descripcion: string,
  ): Promise<void> {
    if (valor >= UMBRAL_NOTA_BAJA) return;

    await this.enviar(
      destinatario,
      `Nueva nota registrada en ${curso}`,
      html`
        <p>Hola ${nombre},</p>
        <p>Te registraron una nota de <strong>${valor}</strong> en <strong>${curso}</strong> (${descripcion}).</p>
        <p>Esta nota está por debajo del mínimo aprobatorio. Te recomendamos hablar con tu profesor.</p>
      `,
    );
  }

  async enviarAvisoMaterialNuevo(destinatario: string, nombre: string, curso: string, titulo: string): Promise<void> {
    await this.enviar(
      destinatario,
      `Nuevo material publicado en ${curso}`,
      html`
        <p>Hola ${nombre},</p>
        <p>Se publicó nuevo material en <strong>${curso}</strong>: <strong>${titulo}</strong>.</p>
        <p>Ingresa a Skolar para consultarlo.</p>
      `,
    );
  }

  private async enviar(destinatario: string, asunto: string, contenido: string): Promise<void> {
    // El asunto es una cabecera: sin saltos de línea nadie puede añadirle otras cabeceras.
    const subject = asunto.replace(/[\r\n]+/g, ' ').trim();

    if (!this.resend) {
      this.logger.warn(`RESEND_API_KEY no configurada: correo "${subject}" no enviado a ${destinatario}`);
      return;
    }

    // Un correo fallido nunca debe tumbar la operación (asistencia/nota/material) que lo originó.
    try {
      // El SDK de Resend no lanza cuando la API rechaza el envío: informa el fallo en `error`.
      const { error } = await this.resend.emails.send({
        from: this.remitente,
        to: destinatario,
        subject,
        html: contenido,
      });
      if (error) {
        this.registrarFallo(subject, destinatario, error.message);
      }
    } catch (error) {
      this.registrarFallo(subject, destinatario, (error as Error).message);
    }
  }

  private registrarFallo(subject: string, destinatario: string, motivo: string): void {
    this.logger.error(`No se pudo enviar "${subject}" a ${destinatario}: ${motivo}`);
  }
}
