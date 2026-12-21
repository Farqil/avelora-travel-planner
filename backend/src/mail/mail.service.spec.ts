import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailService, rupiah } from './mail.service';

describe('MailService', () => {
  const config = (values: Record<string, string>) =>
    ({
      get: (key: string, fallback?: unknown) => values[key] ?? fallback,
    }) as ConfigService;

  it('builds the email with the JSON transport when no SMTP host is set', async () => {
    const service = new MailService(config({}));
    await expect(
      service.send({ to: 'a@test.dev', subject: 'Hi', text: 'Hello' }),
    ).resolves.toBe(true);
  });

  it('returns false and logs instead of throwing when sending fails', async () => {
    const logSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    // nothing listens on port 1, so the smtp connection is refused.
    const service = new MailService(
      config({ SMTP_HOST: '127.0.0.1', SMTP_PORT: '1' }),
    );
    await expect(
      service.send({ to: 'a@test.dev', subject: 'Hi', text: 'Hello' }),
    ).resolves.toBe(false);
    expect(logSpy).toHaveBeenCalled();
    logSpy.mockRestore();
  });
});

describe('rupiah()', () => {
  it('formats whole rupiah with Indonesian separators', () => {
    expect(rupiah(1500000).replace(/\s/g, ' ')).toBe('Rp 1.500.000');
  });
});
