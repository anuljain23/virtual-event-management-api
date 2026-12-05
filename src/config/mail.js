import nodemailer from 'nodemailer';
export function createMailTransport(config) {
  if (config.mailMode === 'preview') return nodemailer.createTransport({ streamTransport: true, buffer: true });
  return nodemailer.createTransport({
    ...config.smtp, requireTLS: !config.smtp.secure,
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000
  });
}
