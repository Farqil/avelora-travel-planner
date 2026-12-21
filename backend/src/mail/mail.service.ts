import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, Transporter } from 'nodemailer';

/** one plain-text email */
export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/** sends email over smtp; a failed email is logged and never breaks a request */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter;
  private readonly from: string;

  constructor(config: ConfigService) {
    const host = config.get<string>('SMTP_HOST');
    this.from = config.get<string>(
      'MAIL_FROM',
      'Avelora <no-reply@avelora.local>',
    );
    this.transporter = host
      ? createTransport({ host, port: Number(config.get('SMTP_PORT', 1025)) })
      : createTransport({ jsonTransport: true });
  }

  /** sends one email; true when it went out */
  async send(message: MailMessage): Promise<boolean> {
    try {
      await this.transporter.sendMail({ from: this.from, ...message });
      return true;
    } catch (error) {
      this.logger.error(
        `Could not send "${message.subject}" to ${message.to}`,
        error as Error,
      );
      return false;
    }
  }
}

// built once: creating an intl formatter is slow
const idr = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

/** rupiah for emails and messages: 1500000 -> "Rp 1.500.000" */
export function rupiah(amount: number): string {
  return idr.format(amount);
}
