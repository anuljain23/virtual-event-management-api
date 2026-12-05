// Read and validate runtime settings once at startup; fail early if configuration is invalid.

import dotenv from 'dotenv';

// Only called by the server; importing the app never reads .env or starts a listener.
export function loadConfig() {
  dotenv.config();
  const { env } = process;
  const port = Number(env.PORT ?? 3000);
  const bcryptRounds = Number(env.BCRYPT_ROUNDS ?? 12);
  const jwtSecret = env.JWT_SECRET;
  const jwtExpiresIn = env.JWT_EXPIRES_IN ?? '1h';
  const mailMode = env.MAIL_MODE ?? 'preview';
  const smtpPort = Number(env.SMTP_PORT || 587);

  // Validate numeric and security settings before creating the server.
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error('PORT must be an integer from 1 to 65535');
  if (!jwtSecret || Buffer.byteLength(jwtSecret) < 32)
    throw new Error('JWT_SECRET must contain at least 32 bytes; see .env.example');
  if (!/^\d+[smhd]$/.test(jwtExpiresIn) || parseInt(jwtExpiresIn, 10) < 1)
    throw new Error('JWT_EXPIRES_IN must be a positive duration, e.g. 1h');
  if (!Number.isInteger(bcryptRounds) || bcryptRounds < 10 || bcryptRounds > 15)
    throw new Error('BCRYPT_ROUNDS must be 10–15');
  if (!['preview', 'smtp'].includes(mailMode)) throw new Error('MAIL_MODE must be preview or smtp');

  // Preview mode needs no credentials; real delivery requires SMTP configuration.
  if (mailMode === 'smtp' && (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS || !env.MAIL_FROM))
    throw new Error('SMTP mode requires SMTP_HOST, SMTP_USER, SMTP_PASS and MAIL_FROM');
  if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535)
    throw new Error('Invalid SMTP_PORT');
  if (env.SMTP_SECURE && !['true', 'false'].includes(env.SMTP_SECURE))
    throw new Error('SMTP_SECURE must be true or false');
  return {
    port, jwtSecret, jwtExpiresIn, bcryptRounds, mailMode,
    smtp: {
      host: env.SMTP_HOST,
      port: smtpPort,
      secure: env.SMTP_SECURE === 'true',
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS }
    },
    mailFrom: env.MAIL_FROM || 'events@example.com'
  };
}
