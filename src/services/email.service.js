// Compose registration confirmations and report whether the mail transport accepted them.

// Only this boundary knows about the external mail provider.
export function createEmailService(transport, { mailFrom, mailMode }) {
  return {
    async sendRegistration(user, event) {
      const info = await transport.sendMail({
        from: mailFrom, to: user.email,
        subject: 'Event Registration Confirmation',
        text: `Hi ${user.name},\n\nYour registration for ${event.title} has been confirmed.\n\nDate: ${event.date}\nTime: ${event.time} (${event.timezone})\n\nThank you for registering!\nVirtual Event Management Team`
      });

      // An SMTP rejection must not be reported as a successful send.
      if (mailMode !== 'preview' && (!Array.isArray(info.accepted) || !info.accepted.length))
        throw new Error('SMTP provider did not accept recipient');
      return { status: mailMode === 'preview' ? 'preview' : 'sent' };
    }
  };
}
