import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { redis } from './redis.js';
import { config } from './config.js';
import { detectOtp } from './otp.js';

/*
 * Redis layout (every key expires when the inbox does):
 *   meta:{address}      JSON  { tokenHash, createdAt, expiresAt }   – inbox exists while this exists
 *   inbox:{address}     LIST  message ids, newest first
 *   msg:{id}            JSON  message metadata + preview + otp + attachment list
 *   body:{id}           JSON  { text, html } – kept apart so listing an inbox stays cheap
 *   att:{id}:{index}    BLOB  raw attachment bytes
 */

export const events = new EventEmitter();

const k = {
  meta: (address) => `meta:${address}`,
  inbox: (address) => `inbox:${address}`,
  msg: (id) => `msg:${id}`,
  body: (id) => `body:${id}`,
  att: (id, i) => `att:${id}:${i}`,
};

const RANDOM_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

function randomUsername(length = 10) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  // First char is a letter so the address never looks like a phone number.
  out += RANDOM_ALPHABET[bytes[0] % 26];
  for (let i = 1; i < length; i++) out += RANDOM_ALPHABET[bytes[i] % RANDOM_ALPHABET.length];
  return out;
}

const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export function tokenMatches(meta, token) {
  if (!meta || typeof token !== 'string' || token.length === 0) return false;
  const a = Buffer.from(meta.tokenHash, 'hex');
  const b = Buffer.from(hashToken(token), 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Creates an inbox. Returns { address, token, expiresAt } or null when a
 * custom username is already taken.
 */
export async function createInbox({ username, domain }) {
  const custom = Boolean(username);
  for (let attempt = 0; attempt < 5; attempt++) {
    const name = custom ? username : randomUsername();
    const address = `${name}@${domain}`;
    const token = crypto.randomBytes(24).toString('base64url');
    const createdAt = Date.now();
    const expiresAt = createdAt + config.inboxTtlMs;
    const meta = JSON.stringify({ tokenHash: hashToken(token), createdAt, expiresAt });

    // NX makes creation atomic: two people cannot claim the same address.
    const ok = await redis.set(k.meta(address), meta, 'PX', config.inboxTtlMs, 'NX');
    if (ok) return { address, token, createdAt, expiresAt };
    if (custom) return null;
  }
  throw new Error('Could not allocate a random address');
}

export async function getInboxMeta(address) {
  const raw = await redis.get(k.meta(address));
  return raw ? JSON.parse(raw) : null;
}

export async function inboxExists(address) {
  return (await redis.exists(k.meta(address))) === 1;
}

export async function listMessages(address) {
  const ids = await redis.lrange(k.inbox(address), 0, -1);
  if (ids.length === 0) return [];
  const raws = await redis.mget(ids.map(k.msg));
  return raws.filter(Boolean).map((raw) => JSON.parse(raw));
}

export async function getMessage(id) {
  const [rawMsg, rawBody] = await redis.mget(k.msg(id), k.body(id));
  if (!rawMsg) return null;
  const msg = JSON.parse(rawMsg);
  const body = rawBody ? JSON.parse(rawBody) : { text: '', html: '' };
  return { ...msg, ...body };
}

export async function markSeen(msg) {
  if (msg.seen) return;
  const { text, html, ...meta } = msg;
  // XX + KEEPTTL: only update if it still exists and keep its expiry.
  await redis.set(k.msg(msg.id), JSON.stringify({ ...meta, seen: true }), 'KEEPTTL', 'XX');
}

export async function getAttachment(id, index) {
  return redis.getBuffer(k.att(id, index));
}

export async function deleteInbox(address) {
  const ids = await redis.lrange(k.inbox(address), 0, -1);
  const keys = [k.meta(address), k.inbox(address)];
  if (ids.length) {
    const raws = await redis.mget(ids.map(k.msg));
    raws.forEach((raw, i) => {
      keys.push(k.msg(ids[i]), k.body(ids[i]));
      if (raw) {
        const { attachments = [] } = JSON.parse(raw);
        attachments.forEach((a) => keys.push(k.att(ids[i], a.index)));
      }
    });
  }
  await redis.del(...keys);
  events.emit('inbox:deleted', address);
}

function makePreview(text) {
  return (text || '').replace(/\s+/g, ' ').trim().slice(0, 140);
}

function formatAddressList(field) {
  if (!field) return [];
  const list = Array.isArray(field) ? field : [field];
  return list.flatMap((f) => f.value || []).map((v) => ({ name: v.name || '', address: v.address || '' }));
}

/** Persists a parsed email (from mailparser) into an existing inbox. */
export async function saveMessage(address, parsed) {
  const meta = await getInboxMeta(address);
  if (!meta) return null;

  const expiresAt = meta.expiresAt;
  if (expiresAt <= Date.now()) return null;

  const id = crypto.randomBytes(16).toString('hex');
  const from = formatAddressList(parsed.from)[0] || { name: '', address: '' };
  const text = parsed.text || '';
  const html = parsed.html || parsed.textAsHtml || '';
  const subject = parsed.subject || '(no subject)';

  const attachments = (parsed.attachments || [])
    .filter((a) => !a.related) // inline cid images are already embedded in the html
    .map((a, index) => ({
      index,
      filename: a.filename || `attachment-${index + 1}`,
      contentType: a.contentType || 'application/octet-stream',
      size: a.size ?? a.content?.length ?? 0,
      content: a.content,
    }));

  const msg = {
    id,
    address,
    from,
    to: formatAddressList(parsed.to),
    subject,
    date: (parsed.date || new Date()).toISOString(),
    receivedAt: new Date().toISOString(),
    preview: makePreview(text),
    otp: detectOtp(subject, text),
    attachments: attachments.map(({ content, ...rest }) => rest),
    seen: false,
  };

  const tx = redis.multi();
  tx.set(k.msg(id), JSON.stringify(msg), 'PXAT', expiresAt);
  tx.set(k.body(id), JSON.stringify({ text, html }), 'PXAT', expiresAt);
  for (const a of attachments) {
    if (a.content) tx.set(k.att(id, a.index), a.content, 'PXAT', expiresAt);
  }
  tx.lpush(k.inbox(address), id);
  tx.pexpireat(k.inbox(address), expiresAt);
  await tx.exec();

  await trimInbox(address);
  events.emit('message', msg);
  return msg;
}

/** Keeps at most MAX_MESSAGES_PER_INBOX messages, dropping the oldest. */
async function trimInbox(address) {
  const overflow = await redis.lrange(k.inbox(address), config.maxMessagesPerInbox, -1);
  if (overflow.length === 0) return;
  const raws = await redis.mget(overflow.map(k.msg));
  const keys = [];
  raws.forEach((raw, i) => {
    keys.push(k.msg(overflow[i]), k.body(overflow[i]));
    if (raw) JSON.parse(raw).attachments.forEach((a) => keys.push(k.att(overflow[i], a.index)));
  });
  await redis.multi().ltrim(k.inbox(address), 0, config.maxMessagesPerInbox - 1).del(...keys).exec();
}
