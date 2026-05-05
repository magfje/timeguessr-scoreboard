import { Hono } from "hono";
import { cors } from "hono/cors";
import { html } from "./frontend";

type Bindings = {
  DB: D1Database;
  SLACK_WORKER?: Fetcher;        // service binding to timeguessr-slack
  SLACK_WEBHOOK_SECRET?: string; // shared secret
};

const app = new Hono<{ Bindings: Bindings }>();

app.use("/*", cors());

// ─── Helpers ───

function sanitizeName(name: string): string {
  return name.replace(/[<>"'&]/g, "").trim().slice(0, 40);
}

function sanitizeDailyInfo(info: any[]): any[] {
  return info.map((r) => ({
    img:
      typeof r.img === "string" && r.img.startsWith("https://") ? r.img : "",
    country:
      typeof r.country === "string"
        ? r.country.replace(/[<>"'&]/g, "").slice(0, 40)
        : "",
    year: typeof r.year === "number" ? r.year : 0,
    desc:
      typeof r.desc === "string"
        ? r.desc.replace(/[<>"'&]/g, "").slice(0, 500)
        : "",
  }));
}

function generateToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// Notify the Slack worker about a score submission (fire-and-forget)
async function notifySlack(
  env: Bindings,
  db: D1Database,
  playerName: string,
  dailyNumber: number,
  totalScore: number
) {
  if (!env.SLACK_WORKER || !env.SLACK_WEBHOOK_SECRET) {
    console.log("[notifySlack] early return - missing bindings", {
      hasWorker: !!env.SLACK_WORKER,
      hasSecret: !!env.SLACK_WEBHOOK_SECRET,
    });
    return;
  }

  console.log("[notifySlack] looking up groups for player:", playerName);

  // Find all groups this player belongs to
  const groups = await db
    .prepare("SELECT group_slug FROM group_members WHERE player_name = ?")
    .bind(playerName)
    .all();

  console.log("[notifySlack] groups found:", JSON.stringify(groups.results));

  for (const row of groups.results) {
    console.log("[notifySlack] firing fetch for group:", row.group_slug);
    try {
      const res = await env.SLACK_WORKER.fetch(
        new Request("https://internal/webhook/score-submitted", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${env.SLACK_WEBHOOK_SECRET}`,
          },
          body: JSON.stringify({
            group_slug: row.group_slug,
            player_name: playerName,
            daily_number: dailyNumber,
            total_score: totalScore,
          }),
        })
      );
      const body = await res.text();
      console.log(`[notifySlack] response for group ${row.group_slug}: status=${res.status} body=${body}`);
    } catch (e) {
      console.error(`[notifySlack] fetch failed for group ${row.group_slug}:`, e);
    }
  }
}

// Authenticate a player: returns the player name if valid, null otherwise.
// If the player doesn't exist yet, creates them and returns the new token.
async function authenticatePlayer(
  db: D1Database,
  name: string,
  token?: string
): Promise<{ ok: boolean; token?: string; error?: string }> {
  const safeName = sanitizeName(name);
  if (!safeName) return { ok: false, error: "Invalid player name" };

  const existing = await db
    .prepare("SELECT token FROM players WHERE name = ?")
    .bind(safeName)
    .first();

  if (existing) {
    // Player exists — token must match
    if (!token || existing.token !== token) {
      return {
        ok: false,
        error: "Name already taken. If this is you, check your token.",
      };
    }
    return { ok: true, token: token };
  } else {
    // New player — create with provided token or generate one
    const newToken = token || generateToken();
    await db
      .prepare("INSERT INTO players (name, token) VALUES (?, ?)")
      .bind(safeName, newToken)
      .run();
    return { ok: true, token: newToken };
  }
}

// ─── Frontend ───

app.get("/", (c) => c.html(html(c.req.url)));
app.get("/g/:slug", (c) => c.html(html(c.req.url)));
app.get("/g/:slug/*", (c) => c.html(html(c.req.url)));

// ─── PLAYER REGISTRATION ───

// Register / validate a player name
app.post("/api/register", async (c) => {
  const { name, token } = await c.req.json();
  if (!name) return c.json({ error: "Name required" }, 400);

  const result = await authenticatePlayer(c.env.DB, name, token);
  if (!result.ok) return c.json({ error: result.error }, 403);

  return c.json({ ok: true, name: sanitizeName(name), token: result.token });
});

// Check if a name is available
app.get("/api/players/:name/available", async (c) => {
  const name = sanitizeName(c.req.param("name"));
  const existing = await c.env.DB.prepare(
    "SELECT name FROM players WHERE name = ?"
  )
    .bind(name)
    .first();
  return c.json({ available: !existing, name });
});

app.get("/api/players/:name/groups", async (c) => {
  const name = sanitizeName(c.req.param("name"));
  const rows = await c.env.DB.prepare(
    "SELECT gm.group_slug, g.name FROM group_members gm JOIN groups g ON g.slug = gm.group_slug WHERE gm.player_name = ?"
  )
    .bind(name)
    .all();
  return c.json({ groups: rows.results });
});

// ─── GROUPS ───

app.post("/api/groups", async (c) => {
  const { slug, name } = await c.req.json();
  if (!slug || !name) return c.json({ error: "slug and name required" }, 400);

  const normalized = slug.toLowerCase().replace(/[^a-z0-9-]/g, "");
  if (normalized.length < 2 || normalized.length > 32) {
    return c.json(
      { error: "Slug must be 2-32 chars, lowercase alphanumeric + dashes" },
      400
    );
  }

  const existing = await c.env.DB.prepare(
    "SELECT slug FROM groups WHERE slug = ?"
  )
    .bind(normalized)
    .first();
  if (existing) return c.json({ error: "Group already exists" }, 409);

  await c.env.DB.prepare("INSERT INTO groups (slug, name) VALUES (?, ?)")
    .bind(normalized, sanitizeName(name))
    .run();
  return c.json({ ok: true, slug: normalized, name: sanitizeName(name) });
});

app.get("/api/groups/:slug", async (c) => {
  const slug = c.req.param("slug");
  const group = await c.env.DB.prepare(
    "SELECT * FROM groups WHERE slug = ?"
  )
    .bind(slug)
    .first();
  if (!group) return c.json({ error: "Group not found" }, 404);

  const members = await c.env.DB.prepare(
    "SELECT player_name, joined_at FROM group_members WHERE group_slug = ? ORDER BY joined_at"
  )
    .bind(slug)
    .all();

  return c.json({
    slug: group.slug,
    name: group.name,
    members: members.results.map((m: any) => m.player_name),
  });
});

app.post("/api/groups/:slug/join", async (c) => {
  const slug = c.req.param("slug");
  const { player, token } = await c.req.json();
  if (!player || !token) return c.json({ error: "player and token required" }, 400);

  // Verify identity
  const auth = await authenticatePlayer(c.env.DB, player, token);
  if (!auth.ok) return c.json({ error: auth.error }, 403);

  const group = await c.env.DB.prepare(
    "SELECT slug FROM groups WHERE slug = ?"
  )
    .bind(slug)
    .first();
  if (!group) return c.json({ error: "Group not found" }, 404);

  const safeName = sanitizeName(player);
  await c.env.DB.prepare(
    "INSERT OR IGNORE INTO group_members (group_slug, player_name) VALUES (?, ?)"
  )
    .bind(slug, safeName)
    .run();

  return c.json({ ok: true });
});

app.post("/api/groups/:slug/leave", async (c) => {
  const slug = c.req.param("slug");
  const { player, token } = await c.req.json();

  const auth = await authenticatePlayer(c.env.DB, player, token);
  if (!auth.ok) return c.json({ error: auth.error }, 403);

  await c.env.DB.prepare(
    "DELETE FROM group_members WHERE group_slug = ? AND player_name = ?"
  )
    .bind(slug, sanitizeName(player))
    .run();
  return c.json({ ok: true });
});

app.get("/api/groups/:slug/daily/:number", async (c) => {
  const slug = c.req.param("slug");
  const num = parseInt(c.req.param("number"));

  const daily = await c.env.DB.prepare(
    "SELECT * FROM dailies WHERE daily_number = ?"
  )
    .bind(num)
    .first();
  const submissions = await c.env.DB.prepare(
    `SELECT s.player_name, s.rounds_json, s.total_score, s.created_at
     FROM submissions s
     INNER JOIN group_members gm ON gm.player_name = s.player_name AND gm.group_slug = ?
     WHERE s.daily_number = ?
     ORDER BY s.total_score DESC`
  )
    .bind(slug, num)
    .all();

  return c.json({
    daily_number: num,
    daily_info: daily ? JSON.parse(daily.rounds_json as string) : null,
    players: submissions.results.map((s: any) => ({
      name: s.player_name,
      rounds: JSON.parse(s.rounds_json),
      total_score: s.total_score,
      submitted_at: s.created_at,
    })),
  });
});

app.get("/api/groups/:slug/dailies", async (c) => {
  const slug = c.req.param("slug");
  const limit = parseInt(c.req.query("limit") || "20");

  const dailies = await c.env.DB.prepare(
    `SELECT d.daily_number, d.created_at,
            COUNT(s.id) as player_count,
            MAX(s.total_score) as top_score,
            (SELECT s2.player_name FROM submissions s2
             INNER JOIN group_members gm2 ON gm2.player_name = s2.player_name AND gm2.group_slug = ?
             WHERE s2.daily_number = d.daily_number
             ORDER BY s2.total_score DESC LIMIT 1) as winner
     FROM dailies d
     INNER JOIN submissions s ON s.daily_number = d.daily_number
     INNER JOIN group_members gm ON gm.player_name = s.player_name AND gm.group_slug = ?
     GROUP BY d.daily_number
     ORDER BY d.daily_number DESC
     LIMIT ?`
  )
    .bind(slug, slug, limit)
    .all();

  return c.json({ dailies: dailies.results });
});

app.get("/api/groups/:slug/leaderboard", async (c) => {
  const slug = c.req.param("slug");
  const results = await c.env.DB.prepare(
    `SELECT player_name,
            COUNT(*) as games_played,
            SUM(total_score) as total_points,
            ROUND(AVG(total_score), 0) as avg_score,
            MAX(total_score) as best_score,
            SUM(CASE WHEN rank = 1 THEN 1 ELSE 0 END) as wins
     FROM (
       SELECT s.*, RANK() OVER (PARTITION BY s.daily_number ORDER BY s.total_score DESC) as rank
       FROM submissions s
       INNER JOIN group_members gm ON gm.player_name = s.player_name AND gm.group_slug = ?
     )
     GROUP BY player_name
     ORDER BY wins DESC, avg_score DESC`
  )
    .bind(slug)
    .all();

  return c.json({ leaderboard: results.results });
});

// ─── GLOBAL ENDPOINTS ───

app.post("/api/submit", async (c) => {
  const body = await c.req.json();
  const { player, token, daily_number, rounds, daily_info } = body;

  if (!player || !daily_number || !rounds || rounds.length !== 5) {
    return c.json({ error: "Invalid payload" }, 400);
  }

  // Authenticate (creates player if new, validates token if existing)
  const auth = await authenticatePlayer(c.env.DB, player, token);
  if (!auth.ok) return c.json({ error: auth.error }, 403);

  const safeName = sanitizeName(player);
  const totalScore = rounds.reduce(
    (s: number, r: { tt: number }) => s + r.tt,
    0
  );

  if (daily_info && daily_info.length === 5) {
    await c.env.DB.prepare(
      "INSERT OR IGNORE INTO dailies (daily_number, rounds_json) VALUES (?, ?)"
    )
      .bind(daily_number, JSON.stringify(sanitizeDailyInfo(daily_info)))
      .run();
  }

  await c.env.DB.prepare(
    `INSERT INTO submissions (daily_number, player_name, rounds_json, total_score)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(daily_number, player_name) DO UPDATE SET
       rounds_json = excluded.rounds_json, total_score = excluded.total_score`
  )
    .bind(daily_number, safeName, JSON.stringify(rounds), totalScore)
    .run();

  // Notify Slack (fire and forget — don't block the response)
  const ctx = c.executionCtx;
  ctx.waitUntil(notifySlack(c.env, c.env.DB, safeName, daily_number, totalScore));

  // Return the token so the client can store it
  return c.json({ ok: true, total_score: totalScore, token: auth.token });
});

app.get("/api/daily/:number", async (c) => {
  const num = parseInt(c.req.param("number"));
  const daily = await c.env.DB.prepare(
    "SELECT * FROM dailies WHERE daily_number = ?"
  )
    .bind(num)
    .first();
  const submissions = await c.env.DB.prepare(
    "SELECT player_name, rounds_json, total_score, created_at FROM submissions WHERE daily_number = ? ORDER BY total_score DESC"
  )
    .bind(num)
    .all();

  return c.json({
    daily_number: num,
    daily_info: daily ? JSON.parse(daily.rounds_json as string) : null,
    players: submissions.results.map((s: any) => ({
      name: s.player_name,
      rounds: JSON.parse(s.rounds_json),
      total_score: s.total_score,
      submitted_at: s.created_at,
    })),
  });
});

app.get("/api/dailies", async (c) => {
  const limit = parseInt(c.req.query("limit") || "20");
  const dailies = await c.env.DB.prepare(
    `SELECT d.daily_number, d.created_at,
            COUNT(s.id) as player_count, MAX(s.total_score) as top_score,
            (SELECT player_name FROM submissions WHERE daily_number = d.daily_number ORDER BY total_score DESC LIMIT 1) as winner
     FROM dailies d LEFT JOIN submissions s ON s.daily_number = d.daily_number
     GROUP BY d.daily_number ORDER BY d.daily_number DESC LIMIT ?`
  )
    .bind(limit)
    .all();

  return c.json({ dailies: dailies.results });
});

app.get("/api/leaderboard", async (c) => {
  const results = await c.env.DB.prepare(
    `SELECT player_name, COUNT(*) as games_played, SUM(total_score) as total_points,
            ROUND(AVG(total_score), 0) as avg_score, MAX(total_score) as best_score,
            SUM(CASE WHEN rank = 1 THEN 1 ELSE 0 END) as wins
     FROM (SELECT s.*, RANK() OVER (PARTITION BY daily_number ORDER BY total_score DESC) as rank FROM submissions s)
     GROUP BY player_name ORDER BY wins DESC, avg_score DESC`
  ).all();

  return c.json({ leaderboard: results.results });
});

app.post("/api/decode", async (c) => {
  const { payload } = await c.req.json();
  const b64 = payload.startsWith("tg:") ? payload.slice(3) : payload;
  try {
    return c.json(JSON.parse(decodeURIComponent(escape(atob(b64)))));
  } catch {
    try {
      return c.json(JSON.parse(atob(b64)));
    } catch {
      return c.json({ error: "Invalid" }, 400);
    }
  }
});

export default app;
