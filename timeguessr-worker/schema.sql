-- Players (identity via token)
CREATE TABLE IF NOT EXISTS players (
  name         TEXT PRIMARY KEY,
  token        TEXT NOT NULL UNIQUE,
  created_at   TEXT DEFAULT (datetime('now'))
);

-- Groups
CREATE TABLE IF NOT EXISTS groups (
  slug         TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  created_at   TEXT DEFAULT (datetime('now'))
);

-- Group membership
CREATE TABLE IF NOT EXISTS group_members (
  group_slug   TEXT NOT NULL,
  player_name  TEXT NOT NULL,
  joined_at    TEXT DEFAULT (datetime('now')),
  PRIMARY KEY (group_slug, player_name),
  FOREIGN KEY (group_slug) REFERENCES groups(slug),
  FOREIGN KEY (player_name) REFERENCES players(name)
);

-- Daily challenge metadata
CREATE TABLE IF NOT EXISTS dailies (
  daily_number INTEGER PRIMARY KEY,
  rounds_json  TEXT NOT NULL,
  created_at   TEXT DEFAULT (datetime('now'))
);

-- Player submissions
CREATE TABLE IF NOT EXISTS submissions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  daily_number INTEGER NOT NULL,
  player_name  TEXT NOT NULL,
  rounds_json  TEXT NOT NULL,
  total_score  INTEGER NOT NULL,
  created_at   TEXT DEFAULT (datetime('now')),
  UNIQUE(daily_number, player_name),
  FOREIGN KEY (daily_number) REFERENCES dailies(daily_number),
  FOREIGN KEY (player_name) REFERENCES players(name)
);

CREATE INDEX IF NOT EXISTS idx_submissions_daily ON submissions(daily_number, total_score DESC);
CREATE INDEX IF NOT EXISTS idx_submissions_player ON submissions(player_name);
CREATE INDEX IF NOT EXISTS idx_group_members_player ON group_members(player_name);
CREATE INDEX IF NOT EXISTS idx_players_token ON players(token);
