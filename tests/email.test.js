// Test email composition, preview mode, and SMTP failure handling without real credentials.

import { test, expect, jest } from '@jest/globals';
import { createEmailService } from '../src/services/email.service.js';
import { createMailTransport } from '../src/config/mail.js';
import { fixture, config, futureEvent } from './setup.js';
const user = { name: 'Attendee', email: 'attendee@example.com' };

test('SMTP service uses correct recipient and event details', async () => {
  const transport = { sendMail: jest.fn().mockResolvedValue({ accepted: [user.email] }) };
  const service = createEmailService(transport, { ...config, mailMode: 'smtp' });
  expect(await service.sendRegistration(user, futureEvent)).toEqual({ status: 'sent' });
  expect(transport.sendMail).toHaveBeenCalledWith(expect.objectContaining({
    to: user.email,
    subject: 'Event Registration Confirmation',
    text: expect.stringContaining(futureEvent.title)
  }));
});

test('SMTP rejection is not reported as sent', async () => {
  const service = createEmailService(
    { sendMail: jest.fn().mockResolvedValue({ accepted: [] }) },
    { ...config, mailMode: 'smtp' }
  );
  await expect(service.sendRegistration(user, futureEvent)).rejects.toThrow();
});

test('transport errors propagate to controller', async () => {
  const service = createEmailService(
    { sendMail: jest.fn().mockRejectedValue(new Error('offline')) },
    config
  );
  await expect(service.sendRegistration(user, futureEvent)).rejects.toThrow('offline');
});

test('real Nodemailer preview uses no SMTP network', async () => {
  const service = createEmailService(createMailTransport(config), config);
  expect(await service.sendRegistration(user, futureEvent)).toEqual({ status: 'preview' });
});

test('app preview mode returns preview, not false delivery claim', async () => {
  const f = fixture({ emailService: undefined });
  const organizer = await f.account('organizer');
  const attendee = await f.account('attendee');
  const e = await f.event(organizer);
  const r = await f.auth(f.api.post(`/events/${e.id}/register`), attendee).expect(201);
  expect(r.body.data.notification.status).toBe('preview');
});
