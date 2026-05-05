# TimeGuessr Scoreboard

A competitive scoreboard and Slack bot for [TimeGuessr](https://timeguessr.com) daily challenges, built on Cloudflare Workers.

Track scores with friends, see interactive maps of everyone's guesses, and get Slack notifications as results come in — with spoiler protection until you've submitted your own.

## Architecture

Two Cloudflare Workers sharing a D1 database:

```
timeguessr-worker    — Scoreboard UI + REST API
timeguessr-slack     — Slack bot (slash commands, webhooks, reminders)
```

The scoreboard worker notifies the Slack worker via a service binding whenever a score is submitted.

## Features

**Scoreboard**
- Submit scores via a browser bookmarklet that extracts data from TimeGuessr
- Per-daily and all-time leaderboards
- Interactive Leaflet maps showing guess vs. actual locations
- Group system — create invite-only groups with separate leaderboards
- Spoiler protection — scores are hidden until you submit your own

**Slack Bot**
- `/timeguessr` slash commands: connect channels to groups, check status, post scoreboards
- Real-time notifications when players submit (hints at performance without spoiling)
- Auto-posts full scoreboard once all active players are in
- Configurable daily reminders (weekdays, per-channel hour)
- Multi-workspace support via OAuth

## Tech Stack

- [Hono](https://hono.dev) — Web framework
- [Cloudflare Workers](https://workers.cloudflare.com) — Runtime
- [Cloudflare D1](https://developers.cloudflare.com/d1/) — SQLite database
- [Leaflet](https://leafletjs.com) — Map visualization
- TypeScript

## Setup

### Prerequisites

- [Node.js](https://nodejs.org)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/)
- A Cloudflare account with Workers and D1 enabled
- A Slack app (for the bot)

### Database

Create a D1 database and apply both schemas:

```sh
wrangler d1 create timeguessr-scoreboard
wrangler d1 execute timeguessr-scoreboard --file=timeguessr-worker/schema.sql
wrangler d1 execute timeguessr-scoreboard --file=timeguessr-slack/schema.sql
```

Update the `database_id` in both `wrangler.toml` files.

### Secrets

**timeguessr-worker:**

```sh
cd timeguessr-worker
wrangler secret put SLACK_WEBHOOK_SECRET
```

**timeguessr-slack:**

```sh
cd timeguessr-slack
wrangler secret put SLACK_CLIENT_ID
wrangler secret put SLACK_CLIENT_SECRET
wrangler secret put SLACK_SIGNING_SECRET
wrangler secret put SCOREBOARD_URL       # e.g. https://your-scoreboard.workers.dev
wrangler secret put WEBHOOK_SECRET        # must match SLACK_WEBHOOK_SECRET above
wrangler secret put SLACK_BOT_TOKEN       # optional fallback for single-workspace
```

### Deploy

```sh
cd timeguessr-worker && npm install && wrangler deploy
cd timeguessr-slack && npm install && wrangler deploy
```

## Usage

1. Open the scoreboard URL and register a player name
2. Play the [TimeGuessr daily challenge](https://timeguessr.com)
3. Use the bookmarklet (available on the scoreboard) to submit your score
4. Create or join a group, share the link with friends
5. Connect a Slack channel with `/timeguessr connect <group-code>`

## License

MIT
