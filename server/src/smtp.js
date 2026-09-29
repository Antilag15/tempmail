import fs from 'node:fs';
import { SMTPServer } from 'smtp-server';
import { simpleParser } from 'mailparser';
import { config } from './config.js';
import { parseAddress } from './validate.js';
import { inboxExists, saveMessage } from './store.js';

function smtpError(message, code) {
  const err = new Error(message);
  err.responseCode = code;
  return err;
}

/**
 * Receive-only SMTP server. It never relays: it accepts mail only for
 * addresses on our own DOMAINS whose inbox currently exists.
 */
export function createSmtpServer() {
  const tls = {};
  if (config.smtpTlsKey && config.smtpTlsCert) {
    tls.key = fs.readFileSync(config.smtpTlsKey);
    tls.cert = fs.readFileSync(config.smtpTlsCert);
  }
  const hasTls = Boolean(tls.key);

  const server = new SMTPServer({
    name: config.smtpHostname,
    banner: 'Receive-only temporary mail service',
    secure: false,
    ...tls,
    hideSTARTTLS: !hasTls,
    authOptional: true,
    disabledCommands: hasTls ? ['AUTH'] : ['AUTH', 'STARTTLS'],
    size: config.maxMessageBytes,
    maxClients: 200,
    socketTimeout: 60_000,
    closeTimeout: 30_000,
    logger: false,

    onMailFrom(address, session, callback) {
      // Honour the SIZE= extension so oversized mail is rejected up front.
      const declared = Number(address.args?.SIZE || 0);
      if (declared > config.maxMessageBytes) {
        return callback(smtpError(`Message exceeds fixed maximum message size (${config.maxMessageBytes} bytes)`, 552));
      }
      callback();
    },

    async onRcptTo(address, session, callback) {
      try {
        const parsed = parseAddress(address.address);
        if (!parsed) {
          const domain = String(address.address).split('@').pop()?.toLowerCase();
          if (!config.domains.includes(domain)) {
            return callback(smtpError('Relay access denied', 554));
          }
          return callback(smtpError('No such user here', 550));
        }
        if (!(await inboxExists(parsed.address))) {
          return callback(smtpError('Mailbox unavailable or expired', 550));
        }
        callback();
      } catch (err) {
        console.error('[smtp] rcpt error', err);
        callback(smtpError('Temporary server error', 451));
      }
    },

    onData(stream, session, callback) {
      const chunks = [];
      let total = 0;
      stream.on('data', (chunk) => {
        total += chunk.length;
        // Stop buffering once over the limit; the rest is drained and discarded.
        if (total <= config.maxMessageBytes) chunks.push(chunk);
      });
      stream.on('end', async () => {
        if (stream.sizeExceeded || total > config.maxMessageBytes) {
          return callback(smtpError(`Message exceeds fixed maximum message size (${config.maxMessageBytes} bytes)`, 552));
        }
        try {
          const parsed = await simpleParser(Buffer.concat(chunks));
          const recipients = new Set(
            session.envelope.rcptTo.map((r) => parseAddress(r.address)?.address).filter(Boolean),
          );
          for (const rcpt of recipients) {
            const saved = await saveMessage(rcpt, parsed);
            if (saved) console.log(`[smtp] ${saved.id} -> ${rcpt} from ${saved.from.address || '?'}`);
          }
          callback();
        } catch (err) {
          console.error('[smtp] data error', err);
          callback(smtpError('Temporary server error', 451));
        }
      });
      stream.on('error', (err) => {
        console.error('[smtp] stream error', err);
      });
    },
  });

  server.on('error', (err) => console.error('[smtp]', err.message));
  return server;
}
