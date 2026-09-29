// Sends a test email (with an OTP and an attachment) straight to the local SMTP server.
// Usage: npm run send-test -- someone@yourdomain.com [host] [port]
import nodemailer from 'nodemailer';

const [to, host = '127.0.0.1', port = process.env.SMTP_PORT || '2525'] = process.argv.slice(2);
if (!to) {
  console.error('Usage: npm run send-test -- <address> [host] [port]');
  process.exit(1);
}

const code = String(Math.floor(100000 + Math.random() * 900000));
const transport = nodemailer.createTransport({
  host,
  port: Number(port),
  secure: false,
  ignoreTLS: true,
  tls: { rejectUnauthorized: false },
});

const info = await transport.sendMail({
  from: '"Test Sender" <sender@example.org>',
  to,
  subject: `Your verification code is ${code}`,
  text: `Hello!\n\nYour one-time verification code is ${code}. It expires in 10 minutes.\n`,
  html: `<div style="font-family:sans-serif"><h2>Verify your email</h2>
    <p>Your one-time verification code is:</p>
    <p style="font-size:28px;letter-spacing:4px"><b>${code}</b></p>
    <p><a href="https://example.org">Visit example.org</a></p>
    <script>alert('this must never run')</script></div>`,
  attachments: [{ filename: 'hello.txt', content: 'Attachment content for testing.\n' }],
});

console.log(`Sent ${info.messageId} to ${to} via ${host}:${port} (code ${code})`);
