// Centralised, validated configuration read from environment variables.

function int(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number.parseInt(raw, 10);
  if (Number.isNaN(n)) throw new Error(`Env var ${name} must be an integer, got "${raw}"`);
  return n;
}

const domains = (process.env.DOMAINS || 'localhost')
  .split(',')
  .map((d) => d.trim().toLowerCase())
  .filter(Boolean);

if (domains.length === 0) throw new Error('DOMAINS must contain at least one domain');

export const config = {
  domains,
  httpPort: int('HTTP_PORT', 3000),
  smtpPort: int('SMTP_PORT', 25),
  smtpHostname: process.env.SMTP_HOSTNAME || domains[0],
  smtpTlsKey: process.env.SMTP_TLS_KEY || '',
  smtpTlsCert: process.env.SMTP_TLS_CERT || '',
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  inboxTtlMs: int('INBOX_TTL_MINUTES', 60) * 60 * 1000,
  maxMessageBytes: int('MAX_MESSAGE_SIZE', 5 * 1024 * 1024),
  maxMessagesPerInbox: int('MAX_MESSAGES_PER_INBOX', 50),
  rateLimitPerMinute: int('RATE_LIMIT_PER_MINUTE', 120),
  createLimitPerHour: int('CREATE_LIMIT_PER_HOUR', 30),
  // Number of reverse proxies in front of the API (Caddy in docker-compose = 1).
  trustProxy: int('TRUST_PROXY', 0),
};
