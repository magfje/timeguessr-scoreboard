-- One bot token per installed workspace
CREATE TABLE IF NOT EXISTS slack_installations (
  team_id      TEXT PRIMARY KEY,
  team_name    TEXT,
  bot_token    TEXT NOT NULL,
  installed_at TEXT DEFAULT (datetime('now'))
);

-- Slack channel configuration per group
CREATE TABLE IF NOT EXISTS slack_channels (
  group_slug    TEXT PRIMARY KEY,
  channel_id    TEXT NOT NULL,
  team_id       TEXT,               -- workspace that owns this channel
  reminder_hour INTEGER DEFAULT 9,  -- UTC hour for daily reminder (0-23)
  active_days   INTEGER DEFAULT 3,  -- look-back window for "active" players
  created_at    TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (group_slug) REFERENCES groups(slug)
);

-- Track which dailies have had their full scoreboard posted
CREATE TABLE IF NOT EXISTS slack_scoreboards_posted (
  group_slug    TEXT NOT NULL,
  daily_number  INTEGER NOT NULL,
  posted_at     TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (group_slug, daily_number)
);

CREATE INDEX IF NOT EXISTS idx_slack_channels_channel ON slack_channels(channel_id);
