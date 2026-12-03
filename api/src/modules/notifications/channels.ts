import { Resend } from 'resend';
import { NOTIFICATION_CHANNEL, type NotificationChannel } from '../../core/codes.generated.js';

export interface OutgoingMessage {
  email: string;
  phone: string | null;
  name: string;
  subject: string;
  text: string;
}

/** A delivery channel. A channel without its API key is disabled, never failed (B5 improvements 4). */
export interface INotificationChannel {
  readonly code: NotificationChannel;
  readonly enabled: boolean;
  send(message: OutgoingMessage): Promise<void>;
}

/** In-app rows are the inbox itself: delivering one only marks it sent. */
export class InAppChannel implements INotificationChannel {
  readonly code = NOTIFICATION_CHANNEL.in_app;
  readonly enabled = true;
  async send(): Promise<void> {}
}

export class EmailChannel implements INotificationChannel {
  readonly code = NOTIFICATION_CHANNEL.email;
  readonly enabled: boolean;
  private readonly client: Resend | undefined;

  constructor(
    apiKey: string,
    private readonly from: string,
  ) {
    this.enabled = Boolean(apiKey && from);
    this.client = this.enabled ? new Resend(apiKey) : undefined;
  }

  async send(m: OutgoingMessage): Promise<void> {
    const { error } = await this.client!.emails.send({
      from: this.from,
      to: m.email,
      subject: m.subject,
      text: m.text,
    });
    if (error) throw new Error(`email: ${error.message}`);
  }
}

/** The company's WhatsApp provider over plain fetch: POST {to, message} with a bearer key. */
export class WhatsAppChannel implements INotificationChannel {
  readonly code = NOTIFICATION_CHANNEL.whatsapp;
  readonly enabled: boolean;

  constructor(
    private readonly url: string,
    private readonly apiKey: string,
  ) {
    this.enabled = Boolean(url && apiKey);
  }

  async send(m: OutgoingMessage): Promise<void> {
    if (!m.phone) return; // no number on file: nothing to send, not a failure
    const res = await fetch(this.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ to: m.phone, message: `${m.subject}\n${m.text}` }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`whatsapp: HTTP ${res.status}`);
  }
}
