import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { config } from './config.js';
import { redis } from './redis.js';
import { MESSAGE_ID_RE, isValidDomain, parseAddress, validateUsername } from './validate.js';
import {
  createInbox,
  deleteInbox,
  getAttachment,
  getInboxMeta,
  getMessage,
  listMessages,
  markSeen,
  tokenMatches,
} from './store.js';

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Express 5 forwards rejected promises to the error handler automatically.
const tokenOf = (req) => req.get('x-inbox-token') || '';

/** Loads the inbox named in :address and checks the caller owns it. */
async function requireInbox(req, _res, next) {
  const parsed = parseAddress(req.params.address);
  if (!parsed) throw new HttpError(400, 'Invalid address');
  const meta = await getInboxMeta(parsed.address);
  if (!meta) throw new HttpError(404, 'Inbox not found or expired');
  if (!tokenMatches(meta, tokenOf(req))) throw new HttpError(403, 'Not your inbox');
  req.inbox = { address: parsed.address, ...meta };
  next();
}

/** Loads the message in :id and checks the caller owns its inbox. */
async function requireMessage(req, _res, next) {
  if (!MESSAGE_ID_RE.test(req.params.id)) throw new HttpError(400, 'Invalid message id');
  const msg = await getMessage(req.params.id);
  if (!msg) throw new HttpError(404, 'Message not found or expired');
  const meta = await getInboxMeta(msg.address);
  if (!tokenMatches(meta, tokenOf(req))) throw new HttpError(403, 'Not your message');
  req.message = msg;
  next();
}

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(express.json({ limit: '10kb' }));

  const apiLimiter = rateLimit({
    windowMs: 60_000,
    limit: config.rateLimitPerMinute,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests, slow down.' },
  });
  const createLimiter = rateLimit({
    windowMs: 60 * 60_000,
    limit: config.createLimitPerHour,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many new addresses from this IP, try again later.' },
  });

  const api = express.Router();
  api.use(apiLimiter);

  api.get('/health', async (_req, res) => {
    await redis.ping();
    res.json({ ok: true });
  });

  api.get('/domains', (_req, res) => {
    res.json({ domains: config.domains, ttlMinutes: Math.round(config.inboxTtlMs / 60_000) });
  });

  api.post('/inbox', createLimiter, async (req, res) => {
    const body = req.body || {};
    const domain = String(body.domain || config.domains[0]).toLowerCase();
    if (!isValidDomain(domain)) throw new HttpError(400, 'Unknown domain');

    let username;
    if (body.username !== undefined && body.username !== null && body.username !== '') {
      username = String(body.username).trim().toLowerCase();
      const error = validateUsername(username);
      if (error) throw new HttpError(400, error);
    }

    const inbox = await createInbox({ username, domain });
    if (!inbox) throw new HttpError(409, 'That address is already in use. Try another one.');
    res.status(201).json(inbox);
  });

  api.get('/inbox/:address', requireInbox, async (req, res) => {
    const messages = await listMessages(req.inbox.address);
    res.json({ address: req.inbox.address, expiresAt: req.inbox.expiresAt, messages });
  });

  api.delete('/inbox/:address', requireInbox, async (req, res) => {
    await deleteInbox(req.inbox.address);
    res.status(204).end();
  });

  api.get('/message/:id', requireMessage, async (req, res) => {
    await markSeen(req.message);
    res.json({ ...req.message, seen: true });
  });

  api.get('/message/:id/attachments/:index', requireMessage, async (req, res) => {
    const index = Number.parseInt(req.params.index, 10);
    const info = req.message.attachments.find((a) => a.index === index);
    if (!info) throw new HttpError(404, 'Attachment not found');
    const data = await getAttachment(req.message.id, index);
    if (!data) throw new HttpError(404, 'Attachment expired');

    // Always download, never render inline, so attachments can't run in our origin.
    res.set({
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(info.filename)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    });
    res.send(data);
  });

  api.use((_req, _res) => {
    throw new HttpError(404, 'Not found');
  });

  app.use('/api', api);

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    const status = err.status || 500;
    if (status >= 500) console.error('[api]', err);
    res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message });
  });

  return app;
}
