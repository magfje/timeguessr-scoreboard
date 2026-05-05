# TimeGuessr Scoreboard

A lightweight Cloudflare Workers app for tracking and comparing TimeGuessr daily scores with your team.

## Architecture

```
Bookmarklet (browser)
  → extracts localStorage from TimeGuessr
  → encodes as tg:base64 string
  → copied to clipboard

Slack (or paste box)
  → player pastes tg:... string

Worker (Cloudflare)
  → serves frontend at /
  → POST /api/submit stores to D1
  → GET /api/daily/:n returns all players for a daily
  → GET /api/leaderboard returns all-time stats
  → ?daily=996 deep-links to a specific daily
```

## Setup

### Prerequisites
- [Node.js](https://nodejs.org/) 18+ (or [Bun](https://bun.sh/))
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/install-and-update/) (`npm i -g wrangler`)
- A Cloudflare account

### 1. Install dependencies

```bash
npm install
# or
bun install
```

### 2. Create the D1 database

```bash
wrangler d1 create timeguessr-db
```

Copy the `database_id` from the output and paste it into `wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "timeguessr-db"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

### 3. Initialize the schema

```bash
# Local dev
wrangler d1 execute timeguessr-db --local --file=./schema.sql

# Remote (after first deploy)
wrangler d1 execute timeguessr-db --remote --file=./schema.sql
```

### 4. Local development

```bash
npm run dev
# → http://localhost:8787
```

### 5. Deploy

```bash
npm run deploy
# → https://timeguessr-scoreboard.<your-subdomain>.workers.dev
```

## Usage

### Bookmarklet setup
1. Visit the deployed app
2. Go to the **Setup** tab
3. Drag the **📋 Share TG Score** button to your bookmarks bar

### Sharing scores
1. Complete a TimeGuessr daily
2. On the results page, click the bookmarklet
3. Enter your name when prompted
4. Paste the `tg:...` string into Slack
5. Anyone can paste that string into the scoreboard to add your score

### Viewing results
- **Today** — Interactive map + per-round breakdown
- **History** — Browse past dailies (click to load)
- **All-Time** — Wins, average scores, streaks

### Deep-linking
Link directly to a daily's results:
```
https://your-worker.workers.dev/?daily=996
```

## API

| Method | Endpoint             | Description                    |
|--------|---------------------|--------------------------------|
| POST   | `/api/submit`       | Submit a player's score        |
| GET    | `/api/daily/:number`| Get all submissions for a daily|
| GET    | `/api/dailies`      | List recent dailies            |
| GET    | `/api/leaderboard`  | All-time leaderboard           |
| POST   | `/api/decode`       | Decode a tg: payload (utility) |

### Submit payload

```json
{
  "player": "Magnus",
  "daily_number": 996,
  "rounds": [
    { "gl": 52.23, "gn": -0.88, "tl": 52.93, "tn": -1.13, "gy": 2005, "gs": 4582, "ts": 3400, "tt": 7982 },
    ...
  ],
  "daily_info": [
    { "img": "https://...", "country": "UK", "year": 1999, "desc": "..." },
    ...
  ]
}
```

## Future ideas

- **Slack bot** — Auto-detect `tg:` messages, store + reply with summary
- **Spoiler mode** — Hide map until you've played
- **Streaks & badges** — Track consecutive days, perfect rounds
- **Weekly digests** — Auto-post weekly rankings to Slack
