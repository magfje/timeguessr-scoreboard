# TimeGuessr Slack Bot

A Cloudflare Worker that posts TimeGuessr notifications to Slack — daily reminders, playful submission alerts, and full scoreboards when everyone's done.

## What it does

### 🔔 Daily Reminder (cron)
Posts a randomized reminder to configured channels at a set hour (UTC).

> 🗺️ Dust off your atlas brain, the daily TimeGuessr awaits.
> 🎮 Play now · 📊 Scoreboard

### 📍 Score Submitted (webhook)
When a player submits via the bookmarklet, a playful message is posted **without revealing the score**:

> 🎯 **Magnus** just dropped their pins on today's daily! No peeking...
> > *The smug energy is palpable.*
> *3/5 players in*
> Still waiting on: **Erik**, **Ola**

### 🏆 Full Scoreboard (auto-triggered)
When all active players have submitted, the bot posts the final results:

```
🗺️ Daily #996 Results
────────────────────
🥇  Magnus    ████████░░  45,977
🥈  Erik      ███████░░░  42,535
🥉  Ola       ██████░░░░  38,200

👑 Magnus takes the crown! Absolute unit.
😅 Ola — The atlas sends its regards.

📍 View interactive map & details
```

## Setup

### 1. Create a Slack App

1. Go to [api.slack.com/apps](https://api.slack.com/apps) → **Create New App** → **From scratch**
2. Name it "TimeGuessr" (or whatever you like)

3. **Slash Commands** → **Create New Command**:
   - Command: `/timeguessr`
   - Request URL: `https://timeguessr-slack.<your-subdomain>.workers.dev/slack/command`
   - Short Description: "TimeGuessr scoreboard"
   - Usage Hint: `connect <group> | disconnect | status | reminder <hour> | scoreboard`

4. **OAuth & Permissions** → Add these Bot Token Scopes:
   - `chat:write` — post messages
   - `chat:write.public` — post to public channels without joining
   - `commands` — handle slash commands

5. **Install to Workspace** → copy the **Bot User OAuth Token** (`xoxb-...`)

6. **Basic Information** → copy the **Signing Secret**

### 2. Deploy

```bash
cd timeguessr-slack
npm install

# Set the D1 database_id in wrangler.toml (same as the main scoreboard worker)

# Initialize the Slack tables
wrangler d1 execute timeguessr-db --remote --file=./schema.sql

# Set secrets
wrangler secret put SLACK_BOT_TOKEN         # paste xoxb-...
wrangler secret put SLACK_SIGNING_SECRET    # from Basic Information
wrangler secret put SCOREBOARD_URL          # https://timeguessr-scoreboard.you.workers.dev
wrangler secret put WEBHOOK_SECRET          # make up a random string

# Deploy
wrangler deploy
```

### 3. Connect the main scoreboard worker

In the **main worker's** `wrangler.toml`:

```toml
[vars]
SLACK_WORKER_URL = "https://timeguessr-slack.your-subdomain.workers.dev"
```

Then set the shared secret (same value as WEBHOOK_SECRET above):
```bash
cd ../timeguessr-worker
wrangler secret put SLACK_WEBHOOK_SECRET
wrangler deploy
```

### 4. Connect your Slack channel

In any Slack channel, type:

```
/timeguessr connect legala
```

That's it! The bot confirms the connection and starts posting.

## Slash Commands

| Command | Description |
|---------|-------------|
| `/timeguessr connect <group>` | Connect this channel to a scoreboard group |
| `/timeguessr disconnect` | Disconnect this channel |
| `/timeguessr status` | Show group info, active players, today's progress |
| `/timeguessr reminder <hour>` | Set daily reminder time (0-23, UTC) |
| `/timeguessr scoreboard [daily#]` | Force-post the scoreboard for latest or specific daily |
| `/timeguessr help` | Show available commands |

### Examples

```
/timeguessr connect legala          → Connect to the "legala" group
/timeguessr reminder 8              → Remind at 08:00 UTC (09:00 CET)
/timeguessr status                  → Who's submitted today?
/timeguessr scoreboard              → Post today's scoreboard now
/timeguessr scoreboard 996          → Post scoreboard for Daily #996
```

## Architecture

```
                    ┌──────────────────────┐
                    │  timeguessr.com       │
                    │  (bookmarklet click)  │
                    └──────────┬───────────┘
                               │ POST /api/submit
                               ▼
                    ┌──────────────────────┐
                    │  Scoreboard Worker   │
                    │  (timeguessr-worker) │
                    └──────────┬───────────┘
                               │ POST /webhook/score-submitted
                               ▼
┌───────────┐      ┌──────────────────────┐      ┌─────────────┐
│  Cron     │─────▶│  Slack Bot Worker    │─────▶│  Slack API  │
│  Trigger  │      │  (timeguessr-slack)  │      │             │
└───────────┘      └──────────┬───────────┘      └─────────────┘
                              │                         ▲
┌───────────┐                 │                         │
│  /timeguessr ──────────────────────────────────────────┘
│  (slash cmd) │              │
└───────────┘    ┌────────────▼──────────┐
                 │   D1 Database         │
                 │   (shared)            │
                 └───────────────────────┘
```

Both workers share the same D1 database.

## Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| `reminder_hour` | 9 | UTC hour for daily reminder |
| `active_days` | 3 | Look-back window for "active" players |

### Cron schedule

Edit `wrangler.toml` to adjust when the cron runs:

```toml
[triggers]
crons = ["0 9 * * 1-5"]     # Weekdays at 09:00 UTC
# crons = ["0 * * * *"]     # Every hour (checks reminder_hour per channel)
# crons = ["0 7,12 * * 1-5"]  # Weekdays morning + lunch nudge
```

**Note:** The cron fires the check, but reminders only post to channels whose `reminder_hour` matches the current UTC hour. If you want flexibility per-channel, set the cron to run every hour (`0 * * * *`) and control timing per-channel via `/timeguessr reminder`.

## Webhook endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/slack/command` | Slack signature | Slash command handler |
| POST | `/webhook/score-submitted` | Bearer token | Called by main worker |
| POST | `/admin/channels` | Bearer token | Programmatic channel config |
| GET | `/admin/channels` | Bearer token | List configured channels |
| POST | `/admin/trigger-reminder` | Bearer token | Manual reminder trigger |
