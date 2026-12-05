// Choose a local preview transport or an authenticated SMTP transport from configuration.

import nodemailer from 'nodemailer';
export function createMailTransport(config) {
  // The stream transport composes the email locally without sending it.
  if (config.mailMode === 'preview')

    // Use TLS and bounded connection times for real SMTP delivery.
    return nodemailer.createTransport({ streamTransport: true, buffer: true });
  return nodemailer.createTransport({
    ...config.smtp, requireTLS: !config.smtp.secure,
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000
  });
}
