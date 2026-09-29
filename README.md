# TempMail — self-hosted disposable email

A receive-only temporary email service in the style of crowmail / zonagpt temp mail sites.
Visitors get a random address instantly, emails show up in real time, verification codes
are detected automatically, and everything self-destructs after 60 minutes.

- **Frontend:** React 19 + Vite + Tailwind CSS v4, DOMPurify, socket.io-client
- **Backend:** Node.js (Express 5 + socket.io), `smtp-server` + `mailparser`
- **Storage:** Redis (in-memory, every key has a TTL)
- **Proxy / HTTPS:** Caddy (automatic Let's Encrypt certificates)

```
             port 25 (SMTP)                    port 80/443 (HTTPS)
Gmail etc. ───────────────► server:2525        Browser ─────► Caddy (web)
                            smtp-server  ──┐            /api, /socket.io ──► server:3000
                            mailparser     │            everything else  ──► React build
                                           ▼
                                         Redis  (meta:*, inbox:*, msg:*, body:*, att:*  — all with TTL)
```

## Features

- Random 10-character address on first visit — no signup
- Custom username + domain dropdown (domains from `DOMAINS`)
- Copy, Refresh, New address, Delete inbox
- Real-time inbox over socket.io, falling back to polling every 5 s
- Inbox list with sender, subject, preview, relative time, unread in bold
- Message view: HTML sanitised with DOMPurify and rendered in a sandboxed `<iframe>`,
  remote images (tracking pixels) blocked until you click "Show images"
- 4–8 digit OTP detection, shown large with a copy button
- Attachment list with download
- Countdown ring; Redis TTLs delete everything automatically; a new address is created when time runs out
- Inbox persisted in `localStorage`, so reloading keeps it
- Dark/light theme, responsive, FAQ, Privacy and Terms pages

### Security model

- The SMTP server is **receive-only**: no AUTH, no relaying. It rejects recipients on unknown
  domains (`554 Relay access denied`), addresses with no live inbox (`550`), and messages over 5 MB (`552`).
- Creating an inbox returns a secret **access token** (only its SHA-256 hash is stored). The API and
  the socket subscription require it (`X-Inbox-Token` header), so knowing someone's address, even a
  custom one like `john@…`, does not let you read their mail.
- Custom addresses are claimed atomically (`SET NX`), so two people can't hold the same one.
- Per-IP rate limits apply: 120 API requests/min and 30 new addresses/hour, both configurable.
- Email HTML is sanitised with DOMPurify, and scripts, forms, iframes and `<meta>`/`<base>` tags are removed.
  It renders in `<iframe sandbox>` without `allow-scripts`, with a CSP `<meta>` that forbids scripts and
  remote loads. Attachments are always served as `application/octet-stream` downloads.
- Redis runs with persistence disabled, so mail never touches disk.

## Project layout

```
.
├── docker-compose.yml
├── .env.example
├── server/                 Node backend (API + socket.io + SMTP)
│   ├── Dockerfile
│   ├── scripts/send-test.js  sends a test email with an OTP + attachment
│   └── src/
│       ├── index.js        boots HTTP, socket.io and SMTP
│       ├── api.js          REST routes, rate limiting, token checks
│       ├── smtp.js         receive-only SMTP server
│       ├── store.js        Redis data layer
│       ├── otp.js          OTP detection
│       ├── validate.js     username / address validation
│       ├── config.js       environment config
│       └── redis.js
└── client/                 React frontend
    ├── Dockerfile          builds the app and serves it with Caddy
    ├── Caddyfile
    └── src/
        ├── pages/          Home, Faq, Privacy, Terms
        ├── components/     AddressCard, CountdownRing, InboxList, MessageView, …
        ├── hooks/          useInbox (socket + polling + expiry), useTheme
        └── lib/            api client, sanitiser, formatting, storage
```

## REST API

All inbox and message routes need the `X-Inbox-Token` header returned when the inbox was created.

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/domains` | `{ domains, ttlMinutes }` |
| `POST` | `/api/inbox` | Body `{ username?, domain? }`. Returns `201 { address, token, createdAt, expiresAt }`. `409` if the username is taken |
| `GET` | `/api/inbox/:address` | `{ address, expiresAt, messages[] }` (summaries, newest first) |
| `DELETE` | `/api/inbox/:address` | Deletes the inbox and all its messages immediately (`204`) |
| `GET` | `/api/message/:id` | Full message (`text`, `html`, `otp`, `attachments[]`), marks it read |
| `GET` | `/api/message/:id/attachments/:index` | Downloads an attachment |
| `GET` | `/api/health` | Health check (pings Redis) |

Socket.io: emit `subscribe` with `{ address, token }` (the ack returns `{ ok }`), then listen for
`message` (a new message summary) and `deleted`.

### Redis keys

Every key expires at the same moment as its inbox (`PXAT` / `PEXPIREAT`).

| Key | Type | Content |
|---|---|---|
| `meta:{address}` | string (JSON) | `{ tokenHash, createdAt, expiresAt }`; the inbox exists only while this key does |
| `inbox:{address}` | list | message ids, newest first (capped at `MAX_MESSAGES_PER_INBOX`) |
| `msg:{id}` | string (JSON) | from, to, subject, date, preview, otp, attachment list, seen |
| `body:{id}` | string (JSON) | `{ text, html }`, kept separate so listing an inbox stays cheap |
| `att:{id}:{n}` | binary | attachment bytes |

---

## Production setup

### 1. Server requirements

- A VPS with a public IPv4 address and **inbound TCP port 25 reachable**. Many providers block
  port 25; see step 3.
- Docker and the Docker Compose plugin.
- A domain you control, e.g. `example.com`.

### 2. DNS records

Assume the server IP is `203.0.113.10`, the website is `tempmail.example.com`, and you want to
receive mail for `example.com` and `mail.example.com`.

| Type | Name | Value | Purpose |
|---|---|---|---|
| `A` | `mx.example.com` | `203.0.113.10` | host the MX record points to |
| `A` | `tempmail.example.com` | `203.0.113.10` | the website |
| `MX` | `example.com` | `mx.example.com` (priority `10`) | mail for `@example.com` |
| `MX` | `mail.example.com` | `mx.example.com` (priority `10`) | mail for `@mail.example.com` |

Notes:
- An MX record must point to a **hostname** that has an A record, never to an IP address.
- Using a **subdomain** (e.g. `mail.example.com`) for temp mail keeps your main domain's email untouched.
  If `example.com` already has real mailboxes (Google Workspace etc.), **don't** change its MX record.
- Optional but recommended: set reverse DNS (PTR) for `203.0.113.10` to `mx.example.com` in your VPS panel,
  and put the same name in `SMTP_HOSTNAME`.
- Add every receiving domain to `DOMAINS` in `.env`.

Check propagation:

```bash
nslookup -type=mx mail.example.com
```

### 3. Open port 25

**Cloud provider:** many providers block port 25 by default (AWS, GCP, Azure, DigitalOcean, Vultr,
Linode, Hetzner for new accounts, and others). Usually only *outbound* 25 is blocked, but check both.
This service only needs **inbound** 25. If it's blocked, open a support ticket asking to allow port 25,
or use a provider that allows it. On AWS and GCP, also add an inbound rule for TCP 25 to the
security group or firewall.

**Host firewall** (Ubuntu with ufw):

```bash
sudo ufw allow 25/tcp && sudo ufw allow 80/tcp && sudo ufw allow 443/tcp
```

Make sure nothing else is listening on port 25 (Postfix or Exim are sometimes preinstalled):

```bash
sudo ss -ltnp | grep ':25 '
```

Stop and disable it if so, e.g. `sudo systemctl disable --now postfix`.

Test from **another machine** (your home connection may block outbound 25, so a second VPS works better):

```bash
telnet mx.example.com 25
```

You should see `220 mx.example.com ESMTP Receive-only temporary mail service`. Type `QUIT` to exit.

### 4. Configure and start

```bash
git clone <your repo> tempmail && cd tempmail
cp .env.example .env
nano .env        # set DOMAINS, SITE_ADDRESS, SMTP_HOSTNAME
docker compose up -d --build
docker compose logs -f server
```

Caddy gets an HTTPS certificate for `SITE_ADDRESS` automatically. Ports 80 and 443 must be open and the
A record must already resolve. Open `https://tempmail.example.com`.

To serve over plain HTTP by IP (for testing), set `SITE_ADDRESS=:80`.

### 5. Test by sending an email from Gmail

1. Open the site and copy the generated address, e.g. `k3j9x2m1pq@mail.example.com`.
2. In Gmail, compose a new email to that address. For an OTP test use a subject like
   `Your verification code is 482913`. Attach a small file if you want to test attachments.
3. Send. Within a few seconds the email should appear in the inbox without a page refresh,
   with the code shown in a green box.

If nothing arrives:

- `docker compose logs server`: every accepted message is logged as `[smtp] <id> -> address`.
- Gmail sends a bounce to your Gmail inbox when delivery fails, and its error text tells you why:
  - *"DNS Error: … domain not found"*: the MX record is missing or hasn't propagated yet.
  - *"… connection timed out"*: port 25 is blocked (step 3).
  - *"550 Mailbox unavailable or expired"*: the inbox expired or was deleted. Generate a new one.
- Gmail may take a minute on the first delivery to a new domain. Without STARTTLS it shows a red
  "did not encrypt" lock. That's harmless, but see below to add TLS.

### Optional: STARTTLS on SMTP

Get a certificate for `mx.example.com` (e.g. `certbot certonly --standalone -d mx.example.com`),
then uncomment the `volumes` section of the `server` service in `docker-compose.yml` and set:

```ini
SMTP_TLS_KEY=/certs/live/mx.example.com/privkey.pem
SMTP_TLS_CERT=/certs/live/mx.example.com/fullchain.pem
```

The container runs as the `node` user, so make sure it can read those files, then restart it with
`docker compose up -d`.

---

## Local development

Requirements: Node.js 22+ and a local Redis (`docker run -d -p 6379:6379 redis:7-alpine`).

```bash
cp .env.example .env            # for local use set DOMAINS=tempmail.test (any name works)
cd server && npm install && npm run dev
```

In a second terminal:

```bash
cd client && npm install && npm run dev
```

Open http://localhost:5173 (Vite proxies `/api` and `/socket.io` to `localhost:3000`).
Locally, SMTP listens on port 2525. Send a test email (with an OTP and an attachment) to the address shown in the browser:

```bash
cd server && npm run send-test -- yourname@tempmail.test
```

## Configuration (`.env`)

| Variable | Default | Description |
|---|---|---|
| `DOMAINS` | `localhost` | Comma-separated receiving domains; the first is the default |
| `SITE_ADDRESS` | `:80` | Caddy site address (hostname enables automatic HTTPS) |
| `SMTP_HOSTNAME` | first domain | Name in the SMTP greeting |
| `INBOX_TTL_MINUTES` | `60` | Inbox lifetime |
| `MAX_MESSAGE_SIZE` | `5242880` | Max email size in bytes (5 MB) |
| `MAX_MESSAGES_PER_INBOX` | `50` | Oldest messages are dropped beyond this |
| `RATE_LIMIT_PER_MINUTE` | `120` | API requests per IP per minute |
| `CREATE_LIMIT_PER_HOUR` | `30` | New inboxes per IP per hour |
| `SMTP_TLS_KEY` / `SMTP_TLS_CERT` | – | Enable STARTTLS |
| `REDIS_URL` | `redis://localhost:6379` | Set by docker-compose |
| `HTTP_PORT` / `SMTP_PORT` | `3000` / `25` | Set by docker-compose (SMTP 2525 in the container, published as 25) |
| `TRUST_PROXY` | `0` | Number of proxies in front of the API (compose sets `1` for Caddy) so rate limits see real client IPs |

## Scaling notes

The backend is a single process, so SMTP events reach socket.io clients through an in-process
event emitter. To run several instances, add `@socket.io/redis-adapter` and publish new-mail events
through Redis pub/sub.
