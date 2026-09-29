import { config } from './config.js';

// a-z 0-9 . _ -  and 3–30 chars. Dots may not lead, trail or repeat so the
// resulting address is a valid RFC 5321 local part that Gmail etc. will send to.
const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;

const RESERVED = new Set([
  'abuse', 'admin', 'administrator', 'hostmaster', 'info', 'mailer-daemon',
  'noreply', 'no-reply', 'postmaster', 'root', 'security', 'support', 'webmaster',
]);

export function validateUsername(username) {
  if (typeof username !== 'string') return 'Username is required';
  if (!USERNAME_RE.test(username)) {
    return 'Username must be 3–30 characters: a-z, 0-9, dot, underscore or hyphen';
  }
  if (username.startsWith('.') || username.endsWith('.') || username.includes('..')) {
    return 'Username cannot start or end with a dot or contain consecutive dots';
  }
  if (RESERVED.has(username)) return 'That username is reserved';
  return null;
}

export function isValidDomain(domain) {
  return config.domains.includes(domain);
}

/** Parses and validates a full address. Returns { username, domain } or null. */
export function parseAddress(raw) {
  if (typeof raw !== 'string') return null;
  const address = raw.trim().toLowerCase();
  const at = address.lastIndexOf('@');
  if (at <= 0) return null;
  const username = address.slice(0, at);
  const domain = address.slice(at + 1);
  if (!isValidDomain(domain)) return null;
  if (!USERNAME_RE.test(username)) return null;
  return { username, domain, address: `${username}@${domain}` };
}

export const MESSAGE_ID_RE = /^[a-f0-9]{32}$/;
