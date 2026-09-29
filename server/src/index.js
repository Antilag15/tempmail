import http from 'node:http';
import { Server as SocketServer } from 'socket.io';
import { config } from './config.js';
import { redis } from './redis.js';
import { createApp } from './api.js';
import { createSmtpServer } from './smtp.js';
import { events, getInboxMeta, tokenMatches } from './store.js';
import { parseAddress } from './validate.js';

const app = createApp();
const httpServer = http.createServer(app);

const io = new SocketServer(httpServer, {
  path: '/socket.io',
  serveClient: false,
  maxHttpBufferSize: 1e4,
});

const room = (address) => `inbox:${address}`;

io.on('connection', (socket) => {
  // A socket watches exactly one inbox at a time, and only if it holds the token.
  socket.on('subscribe', async (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    try {
      const parsed = parseAddress(payload?.address);
      if (!parsed) return reply({ ok: false, error: 'Invalid address' });
      const meta = await getInboxMeta(parsed.address);
      if (!meta || !tokenMatches(meta, payload?.token)) return reply({ ok: false, error: 'Not authorised' });

      for (const r of socket.rooms) if (r !== socket.id) socket.leave(r);
      socket.join(room(parsed.address));
      reply({ ok: true });
    } catch (err) {
      console.error('[socket]', err);
      reply({ ok: false, error: 'Server error' });
    }
  });

  socket.on('unsubscribe', () => {
    for (const r of socket.rooms) if (r !== socket.id) socket.leave(r);
  });
});

events.on('message', (msg) => io.to(room(msg.address)).emit('message', msg));
events.on('inbox:deleted', (address) => io.to(room(address)).emit('deleted', { address }));

const smtpServer = createSmtpServer();

httpServer.listen(config.httpPort, () => {
  console.log(`[http] API + socket.io listening on :${config.httpPort}`);
});
smtpServer.listen(config.smtpPort, () => {
  console.log(`[smtp] receive-only SMTP listening on :${config.smtpPort} for ${config.domains.join(', ')}`);
});

function shutdown(signal) {
  console.log(`[main] ${signal} received, shutting down`);
  io.close();
  smtpServer.close(() => {});
  httpServer.close(() => {
    redis.quit().finally(() => process.exit(0));
  });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
