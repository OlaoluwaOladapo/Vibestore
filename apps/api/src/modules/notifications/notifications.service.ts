import { Injectable, Logger } from '@nestjs/common';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  /** Optional category for future template routing. */
  tag?: 'auth' | 'order' | 'business' | 'marketing';
}

/**
 * Notifications facade.
 *
 * No transactional email provider (Resend, SES, Termii, ...) has been selected
 * or contracted yet, so the default transport writes to the structured log.
 * Swap in a provider transport by implementing `deliver()` — call sites stay
 * unchanged. Order updates and auth links are therefore never silently lost in
 * development, and nothing is sent externally without an approved provider.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger('Notifications');

  async sendEmail(message: EmailMessage): Promise<void> {
    if (process.env.NODE_ENV === 'test') return;
    await this.deliver(message);
  }

  protected async deliver(message: EmailMessage): Promise<void> {
    // Never log full message bodies that may contain secrets in production.
    this.logger.log(`[email:${message.tag ?? 'general'}] to=${message.to} subject="${message.subject}"`);
    if (process.env.NODE_ENV !== 'production') {
      this.logger.debug(message.text);
    }
  }
}
