# 🔗 URL Shortener + Click Analytics

A full-stack URL shortener that doesn't just shorten links — it tracks every click, caches redirects for speed, and gives you a real analytics dashboard per link.

**🔴 Live app:** [url-shortener-ten-liard.vercel.app](https://url-shortener-ten-liard.vercel.app/)

---

## What it does

- Shortens any long URL into a short, shareable code (or pick your own custom alias)
- Redirects visitors instantly — recently used links are served from a fast in-memory cache instead of hitting the database every time
- Silently logs every click in the background (browser, device, country, referrer) without slowing down the redirect
- Shows a per-link analytics dashboard: total clicks, unique visitors, top referrers, top countries, and clicks over the last 7 days
- Generates a scannable QR code for any short link
- Lets links expire on a set date, or be deactivated without deleting them

---

## How it works

### Creating a short link

```mermaid
flowchart TD
    A["Submit the form\napp/page.tsx"] --> B["Create short code\napp/api/shorten/route.ts"]
    B --> C["Save to database\nlib/prisma.ts"]
```

### Visiting a short link

```mermaid
flowchart TD
    A["Visitor opens link\napp/[shortCode]/route.ts"] --> B{"Already cached?\nlib/redis.ts"}
    B -- "Yes" --> E["Redirect sent\nto the visitor, right away"]
    B -- "No" --> C["Look up & validate\nlib/prisma.ts"]
    C --> E
    E --> F["Log click in background\nlib/logClick.ts"]
    F --> G["Shows up on the dashboard\napp/analytics/[shortCode]/page.tsx"]
```

The important detail the diagram can't show on its own: **"Redirect sent" and "Log click in background" don't happen one after another — they happen in parallel.** The visitor is sent on their way immediately; the click (browser, device, country, referrer) is captured and saved afterward, without ever making them wait for it. On Vercel specifically, this required Next.js's `after()` API to keep the logging alive after the response is sent — without it, the serverless function can shut down mid-write before the click is saved.

Also worth noting: a cached redirect skips the database for the redirect itself — it only touches Postgres briefly afterward, just to fetch the link's id for logging.

---

## Tech stack

| Piece | What's used | Why |
|---|---|---|
| App | Next.js (App Router), TypeScript | One codebase for both the frontend and the API |
| Database | PostgreSQL, via Prisma ORM | Stores links and click history |
| Cache | Redis | Makes repeat redirects fast, avoids hammering the database |
| Hosting | Vercel (app), Neon (Postgres), Upstash (Redis) | Free-tier, production-style hosting split across purpose-built services |
| Geolocation | ip-api.com | Turns a visitor's IP into a country, for analytics |

---

## Features checklist (against the original project spec)

- [x] Base62-encoded short codes, no collisions
- [x] Redis caching so repeat redirects skip the database
- [x] Async click logging: timestamp, country, browser, device, referrer
- [x] Analytics endpoint: total clicks, unique visitors, top referrers, top countries, clicks over last 7 days
- [x] Custom aliases with conflict detection (409 if taken)
- [x] Link expiry → 410 Gone
- [x] Link deactivation → 403 Forbidden (without deleting the link)
- [x] QR code generation endpoint
- [ ] Live-updating dashboard (auto-refresh every 30s) — planned next

---

## What I'd improve next

- **Live-updating analytics** — auto-refresh the dashboard every 30 seconds instead of loading once
- **Skip the database entirely on cache hits** — right now, even a cached redirect makes one small database call just to fetch the link's ID for click logging; storing that ID in Redis alongside the URL would remove that last dependency
- **Rate limiting** on the shorten endpoint, to prevent abuse

---

## Running it locally

```bash
git clone <your-repo-url>
cd url-shortener
npm install

# start local Postgres + Redis
docker compose up -d

# set DATABASE_URL and REDIS_URL in .env (see .env.example)
npx prisma migrate dev

npm run dev
```

---

## A note on this project

This was built end-to-end as a hands-on learning project — including working through some genuinely tricky real-world issues along the way: a breaking change in Prisma 7's connection setup, and a subtle serverless bug where background click-logging was getting cut off by Vercel before it could finish (fixed using Next.js's `after()` API). Debugging those was as much a part of the learning as writing the original code.