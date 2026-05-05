import { Hono } from "hono";
import { postMessage } from "./slack";
import {
  verifySlackRequest,
  parseSlashCommand,
  respondEphemeral,
} from "./verify";
import {
  getReminder,
  getSubmitMessage,
  getWaitingMessage,
  buildScoreboard,
} from "./messages";

type Bindings = {
  DB: D1Database;
  SLACK_CLIENT_ID: string;
  SLACK_CLIENT_SECRET: string;
  SLACK_BOT_TOKEN?: string;      // fallback for existing single-workspace install
  SLACK_SIGNING_SECRET: string;
  SCOREBOARD_URL: string;
  WEBHOOK_SECRET: string;
};

const app = new Hono<{ Bindings: Bindings }>();

function baseUrl(env: Bindings): string {
  return env.SCOREBOARD_URL.replace(/\/$/, "");
}

async function getToken(db: D1Database, teamId: string, fallback?: string): Promise<string> {
  const row = await db
    .prepare("SELECT bot_token FROM slack_installations WHERE team_id = ?")
    .bind(teamId)
    .first();
  return (row?.bot_token as string) ?? fallback ?? "";
}

// ─────────────────────────────────────────────
// SLASH COMMAND: /timeguessr
// ─────────────────────────────────────────────

app.post("/slack/command", async (c) => {
  const rawBody = await c.req.text();

  // Verify the request came from Slack
  const isValid = await verifySlackRequest(
    rawBody,
    c.req.header("x-slack-request-timestamp"),
    c.req.header("x-slack-signature"),
    c.env.SLACK_SIGNING_SECRET
  );

  if (!isValid) {
    return c.text("Invalid signature", 401);
  }

  const cmd = parseSlashCommand(rawBody);
  const args = cmd.text.split(/\s+/).filter(Boolean);
  const subcommand = args[0]?.toLowerCase() || "help";

  // Must respond within 3 seconds — do the work, then respond
  switch (subcommand) {
    case "connect":
      return await handleConnect(c.env, cmd, args);

    case "disconnect":
      return await handleDisconnect(c.env, cmd);

    case "status":
      return await handleStatus(c.env, cmd);

    case "reminder":
      return await handleSetReminder(c.env, cmd, args);

    case "scoreboard":
      return await handleForceScoreboard(c.env, cmd, args);

    case "howto":
      return await handleHowto(c.env, cmd);

    case "register":
      return await handleRegister(c.env, cmd, args);

    case "help":
    default:
      return c.text(HELP_TEXT);
  }
});

const HELP_TEXT = `🗺️ *TimeGuessr Slack Bot*

\`/timeguessr connect <group-code>\` — Connect this channel to a group
\`/timeguessr disconnect\` — Disconnect this channel
\`/timeguessr status\` — Show current connection & active players
\`/timeguessr reminder <hour>\` — Set daily reminder time (UTC, 0-23)
\`/timeguessr scoreboard [daily#]\` — Force-post the scoreboard
\`/timeguessr howto\` — Show new player setup guide
\`/timeguessr register [name]\` — Get a magic link to register on the scoreboard
\`/timeguessr help\` — Show this message`;

// ─── CONNECT ───

async function handleConnect(env: Bindings, cmd: ReturnType<typeof parseSlashCommand>, args: string[]) {
  const groupSlug = args[1]?.toLowerCase();
  if (!groupSlug) {
    return new Response(
      "Usage: `/timeguessr connect <group-code>`\n\nExample: `/timeguessr connect legala`",
    );
  }

  // Verify the group exists
  const group = await env.DB.prepare(
    "SELECT slug, name FROM groups WHERE slug = ?"
  )
    .bind(groupSlug)
    .first();

  if (!group) {
    return new Response(
      `Group \`${groupSlug}\` doesn't exist. Create it first at ${baseUrl(env)}/g/${groupSlug}`
    );
  }

  // Check if this channel is already connected to something
  const existing = await env.DB.prepare(
    "SELECT group_slug FROM slack_channels WHERE channel_id = ?"
  )
    .bind(cmd.channel_id)
    .first();

  if (existing && existing.group_slug !== groupSlug) {
    return new Response(
      `This channel is already connected to \`${existing.group_slug}\`. Run \`/timeguessr disconnect\` first.`
    );
  }

  // Upsert the channel config (including team_id for multi-workspace token lookup)
  await env.DB.prepare(
    `INSERT INTO slack_channels (group_slug, channel_id, team_id, reminder_hour, active_days)
     VALUES (?, ?, ?, 9, 3)
     ON CONFLICT(group_slug) DO UPDATE SET
       channel_id = excluded.channel_id,
       team_id = excluded.team_id`
  )
    .bind(groupSlug, cmd.channel_id, cmd.team_id)
    .run();

  const token = await getToken(env.DB, cmd.team_id, env.SLACK_BOT_TOKEN);

  // Post a public confirmation message
  await postMessage(
    token,
    cmd.channel_id,
    `🗺️ This channel is now connected to *${group.name}* (\`${groupSlug}\`)!\n\n` +
      `I'll post daily reminders at 09:00 UTC and notify you when scores come in.\n` +
      `Use \`/timeguessr reminder <hour>\` to change the reminder time.\n\n` +
      `Scoreboard: ${baseUrl(env)}/g/${groupSlug}`
  );

  return new Response("✅ Connected!");
}

// ─── DISCONNECT ───

async function handleDisconnect(env: Bindings, cmd: ReturnType<typeof parseSlashCommand>) {
  const existing = await env.DB.prepare(
    "SELECT group_slug FROM slack_channels WHERE channel_id = ?"
  )
    .bind(cmd.channel_id)
    .first();

  if (!existing) {
    return new Response("This channel isn't connected to any group.");
  }

  await env.DB.prepare("DELETE FROM slack_channels WHERE channel_id = ?")
    .bind(cmd.channel_id)
    .run();

  return new Response(
    `Disconnected from \`${existing.group_slug}\`. No more notifications.`
  );
}

// ─── HOWTO ───

async function handleHowto(env: Bindings, cmd: ReturnType<typeof parseSlashCommand>) {
  const config = await env.DB.prepare(
    "SELECT group_slug FROM slack_channels WHERE channel_id = ?"
  )
    .bind(cmd.channel_id)
    .first();

  const groupSlug = config?.group_slug as string | undefined;
  const groupUrl = groupSlug
    ? `${baseUrl(env)}/g/${groupSlug}`
    : `${baseUrl(env)}`;

  const groupLine = groupSlug
    ? `*3️⃣  Join your group*\nOpen the scoreboard and join the *${groupSlug}* group:\n${groupUrl}`
    : `*3️⃣  Join your group*\nAsk a channel admin for the group code, then open:\n${groupUrl}`;

  const scoreboardLine = groupSlug
    ? `*1️⃣  Set up your account*\nGo to the scoreboard, create a username, and join the *${groupSlug}* group:\n${groupUrl}\n\n_Shortcut: run \`/timeguessr register [your-name]\` to get a magic link that does this automatically._`
    : `*1️⃣  Set up your account*\nGo to the scoreboard, create a username, and join your group:\n${groupUrl}\n\n_Shortcut: run \`/timeguessr register [your-name]\` to get a magic link that does this automatically._`;

  return new Response(
    `🗺️ *How to play TimeGuessr with this channel*\n\n` +
    scoreboardLine + `\n\n` +
    `*2️⃣  Add the bookmarklet*\nOn the scoreboard page, drag the *Submit Score* bookmarklet to your browser's bookmarks bar.\n\n` +
    `*3️⃣  Play the daily*\nGo to <https://timeguessr.com|timeguessr.com> and play today's daily challenge.\n\n` +
    `*4️⃣  Submit your score*\nWhen you're done, click the bookmarklet in your bookmarks bar. Your score is sent automatically.\n\n` +
    `*5️⃣  That's it!*\nThis channel will post a message when you submit and show the full scoreboard once everyone is in.\n\n` +
    `_Use \`/timeguessr status\` to see who has played today._`
  );
}

// ─── REGISTER ───

async function handleRegister(env: Bindings, cmd: ReturnType<typeof parseSlashCommand>, args: string[]) {
  const rawName = args[1] ?? cmd.user_name;
  const name = rawName.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 30);
  if (!name) {
    return new Response("Could not determine a name. Try: `/timeguessr register yourname`");
  }

  const row = await env.DB
    .prepare("SELECT group_slug FROM slack_channels WHERE channel_id = ?")
    .bind(cmd.channel_id)
    .first();
  if (!row) {
    return new Response("This channel isn't connected to a group yet. Run `/timeguessr connect <group-code>` first.");
  }

  const link = `${baseUrl(env)}/g/${row.group_slug}?tg_name=${encodeURIComponent(name)}`;

  return new Response(
    `Click this link to register as *${name}* on the TimeGuessr scoreboard and join the group:\n${link}\n\n_If that name is already taken, you'll be prompted to choose a different one._`
  );
}

// ─── STATUS ───

async function handleStatus(env: Bindings, cmd: ReturnType<typeof parseSlashCommand>) {
  const config = await env.DB.prepare(
    "SELECT * FROM slack_channels WHERE channel_id = ?"
  )
    .bind(cmd.channel_id)
    .first();

  if (!config) {
    return new Response(
      "This channel isn't connected to any group.\nUse `/timeguessr connect <group-code>` to set it up."
    );
  }

  const groupSlug = config.group_slug as string;
  const activeDays = (config.active_days as number) || 3;
  const reminderHour = config.reminder_hour as number;

  // Get group info
  const group = await env.DB.prepare(
    "SELECT name FROM groups WHERE slug = ?"
  )
    .bind(groupSlug)
    .first();

  // Get active players
  const activePlayers = await env.DB.prepare(
    `SELECT DISTINCT s.player_name
     FROM submissions s
     INNER JOIN group_members gm ON gm.player_name = s.player_name AND gm.group_slug = ?
     WHERE s.created_at >= datetime('now', '-' || ? || ' days')
     ORDER BY s.player_name`
  )
    .bind(groupSlug, activeDays)
    .all();

  const activeNames = activePlayers.results.map(
    (r: any) => r.player_name as string
  );

  // Get today's submissions
  const latestDaily = await env.DB.prepare(
    "SELECT MAX(daily_number) as num FROM dailies"
  ).first();
  const dailyNum = latestDaily?.num as number;

  let todayStatus = "";
  if (dailyNum) {
    const todaySubs = await env.DB.prepare(
      `SELECT DISTINCT s.player_name
       FROM submissions s
       INNER JOIN group_members gm ON gm.player_name = s.player_name AND gm.group_slug = ?
       WHERE s.daily_number = ?`
    )
      .bind(groupSlug, dailyNum)
      .all();

    const submitted = todaySubs.results.map((r: any) => r.player_name);
    const waiting = activeNames.filter((n) => !submitted.includes(n));

    todayStatus = `\n\n*Daily #${dailyNum}:*\n`;
    todayStatus += `✅ Submitted: ${submitted.length > 0 ? submitted.join(", ") : "nobody yet"}\n`;
    todayStatus += `⏳ Waiting: ${waiting.length > 0 ? waiting.join(", ") : "everyone's in!"}`;
  }

  const memberCount = activeNames.length;
  return new Response(
    `*Group:* ${group?.name || groupSlug} (\`${groupSlug}\`)\n` +
      `*Reminder:* ${String(reminderHour).padStart(2, "0")}:00 UTC daily\n` +
      `*Active players (last ${activeDays}d):* ${memberCount > 0 ? activeNames.join(", ") : "none"}\n` +
      `*Scoreboard:* ${baseUrl(env)}/g/${groupSlug}` +
      todayStatus
  );
}

// ─── SET REMINDER TIME ───

async function handleSetReminder(env: Bindings, cmd: ReturnType<typeof parseSlashCommand>, args: string[]) {
  const hour = parseInt(args[1]);
  if (isNaN(hour) || hour < 0 || hour > 23) {
    return new Response(
      "Usage: `/timeguessr reminder <hour>`\nHour must be 0-23 (UTC).\n\n" +
        "Examples:\n• `/timeguessr reminder 8` → 08:00 UTC (09:00 CET)\n" +
        "• `/timeguessr reminder 14` → 14:00 UTC (15:00 CET)"
    );
  }

  const config = await env.DB.prepare(
    "SELECT group_slug FROM slack_channels WHERE channel_id = ?"
  )
    .bind(cmd.channel_id)
    .first();

  if (!config) {
    return new Response(
      "This channel isn't connected yet. Use `/timeguessr connect <group-code>` first."
    );
  }

  await env.DB.prepare(
    "UPDATE slack_channels SET reminder_hour = ? WHERE channel_id = ?"
  )
    .bind(hour, cmd.channel_id)
    .run();

  return new Response(
    `⏰ Daily reminder set to *${String(hour).padStart(2, "0")}:00 UTC*.`
  );
}

// ─── FORCE SCOREBOARD ───

async function handleForceScoreboard(env: Bindings, cmd: ReturnType<typeof parseSlashCommand>, args: string[]) {
  const config = await env.DB.prepare(
    "SELECT * FROM slack_channels WHERE channel_id = ?"
  )
    .bind(cmd.channel_id)
    .first();

  if (!config) {
    return new Response("This channel isn't connected yet.");
  }

  const groupSlug = config.group_slug as string;

  // Use provided daily number or find the latest
  let dailyNum = parseInt(args[1]);
  if (isNaN(dailyNum)) {
    const latest = await env.DB.prepare(
      "SELECT MAX(daily_number) as num FROM dailies"
    ).first();
    dailyNum = latest?.num as number;
  }

  if (!dailyNum) {
    return new Response("No dailies found yet.");
  }

  const token = await getToken(env.DB, cmd.team_id, env.SLACK_BOT_TOKEN);

  // Post the scoreboard (force it even if already posted)
  await postFullScoreboard(
    env.DB,
    token,
    cmd.channel_id,
    groupSlug,
    dailyNum,
    baseUrl(env),
    true // force
  );

  return new Response(`📊 Scoreboard posted for Daily #${dailyNum}!`);
}

// ─────────────────────────────────────────────
// WEBHOOK: Score submitted (from main worker)
// ─────────────────────────────────────────────

app.post("/webhook/score-submitted", async (c) => {
  const secret = c.req.header("Authorization");
  if (secret !== `Bearer ${c.env.WEBHOOK_SECRET}`) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const { group_slug, player_name, daily_number, total_score } =
    await c.req.json();

  if (!group_slug || !player_name || !daily_number) {
    return c.json({ error: "Missing fields" }, 400);
  }

  // Look up channel config for this group
  const config = await c.env.DB.prepare(
    "SELECT * FROM slack_channels WHERE group_slug = ?"
  )
    .bind(group_slug)
    .first();

  if (!config) {
    return c.json({ ok: true, skipped: true });
  }

  const channelId = config.channel_id as string;
  const teamId = config.team_id as string;
  const activeDays = (config.active_days as number) || 3;

  const token = await getToken(c.env.DB, teamId, c.env.SLACK_BOT_TOKEN);

  // Get active players
  const activePlayers = await c.env.DB.prepare(
    `SELECT DISTINCT s.player_name
     FROM submissions s
     INNER JOIN group_members gm ON gm.player_name = s.player_name AND gm.group_slug = ?
     WHERE s.created_at >= datetime('now', '-' || ? || ' days')
     ORDER BY s.player_name`
  )
    .bind(group_slug, activeDays)
    .all();

  const activeNames = activePlayers.results.map(
    (r: any) => r.player_name as string
  );

  // Who has submitted today's daily?
  const todaySubmissions = await c.env.DB.prepare(
    `SELECT DISTINCT s.player_name
     FROM submissions s
     INNER JOIN group_members gm ON gm.player_name = s.player_name AND gm.group_slug = ?
     WHERE s.daily_number = ?`
  )
    .bind(group_slug, daily_number)
    .all();

  const submittedNames = todaySubmissions.results.map(
    (r: any) => r.player_name as string
  );

  const waitingNames = activeNames.filter(
    (n) => !submittedNames.includes(n)
  );

  // Post playful submission notification
  const submitMsg = getSubmitMessage(player_name, total_score);
  const progressLine = `_${submittedNames.length}/${activeNames.length} players in_`;
  const statusLine =
    waitingNames.length > 0
      ? `\n${getWaitingMessage(submittedNames, waitingNames)}`
      : "";

  await postMessage(
    token,
    channelId,
    submitMsg + "\n" + progressLine + statusLine
  );

  // If everyone is in, post the full scoreboard
  if (waitingNames.length === 0 && activeNames.length > 0) {
    await postFullScoreboard(
      c.env.DB,
      token,
      channelId,
      group_slug,
      daily_number,
      baseUrl(c.env),
      false
    );
  }

  return c.json({
    ok: true,
    active: activeNames.length,
    submitted: submittedNames.length,
  });
});

// ─── Post full scoreboard ───

async function postFullScoreboard(
  db: D1Database,
  token: string,
  channelId: string,
  groupSlug: string,
  dailyNumber: number,
  scoreboardUrl: string,
  force: boolean
) {
  if (!force) {
    const alreadyPosted = await db
      .prepare(
        "SELECT 1 FROM slack_scoreboards_posted WHERE group_slug = ? AND daily_number = ?"
      )
      .bind(groupSlug, dailyNumber)
      .first();

    if (alreadyPosted) return;
  }

  const submissions = await db
    .prepare(
      `SELECT s.player_name, s.total_score
       FROM submissions s
       INNER JOIN group_members gm ON gm.player_name = s.player_name AND gm.group_slug = ?
       WHERE s.daily_number = ?
       ORDER BY s.total_score DESC`
    )
    .bind(groupSlug, dailyNumber)
    .all();

  if (submissions.results.length === 0) return;

  const players = submissions.results.map((s: any) => ({
    name: s.player_name as string,
    total_score: s.total_score as number,
  }));

  const url = `${scoreboardUrl}/g/${groupSlug}?daily=${dailyNumber}`;
  const { text, blocks } = buildScoreboard(dailyNumber, players, url);

  await postMessage(token, channelId, text, blocks);

  // Mark as posted (upsert for force mode)
  await db
    .prepare(
      "INSERT OR IGNORE INTO slack_scoreboards_posted (group_slug, daily_number) VALUES (?, ?)"
    )
    .bind(groupSlug, dailyNumber)
    .run();
}

// ─── CRON: Daily reminder ───

async function handleCron(env: Bindings) {
  const now = new Date();
  const currentHour = now.getUTCHours();
  const day = now.getUTCDay(); // 0=Sun, 6=Sat

  // Only send reminders on weekdays
  if (day === 0 || day === 6) return;

  const channels = await env.DB.prepare(
    "SELECT * FROM slack_channels WHERE reminder_hour = ?"
  )
    .bind(currentHour)
    .all();

  for (const config of channels.results) {
    const channelId = config.channel_id as string;
    const groupSlug = config.group_slug as string;
    const teamId = config.team_id as string;

    const token = await getToken(env.DB, teamId, env.SLACK_BOT_TOKEN);
    const reminder = getReminder();
    const groupLink = `${baseUrl(env)}/g/${groupSlug}`;

    await postMessage(
      token,
      channelId,
      `${reminder}\n\n<https://timeguessr.com|🎮 Play now>  ·  <${groupLink}|📊 Scoreboard>`
    );
  }
}

// ─── Admin endpoints (kept for programmatic access) ───

app.post("/admin/channels", async (c) => {
  const secret = c.req.header("Authorization");
  if (secret !== `Bearer ${c.env.WEBHOOK_SECRET}`) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const { group_slug, channel_id, reminder_hour, active_days } =
    await c.req.json();
  if (!group_slug || !channel_id) {
    return c.json({ error: "group_slug and channel_id required" }, 400);
  }
  await c.env.DB.prepare(
    `INSERT INTO slack_channels (group_slug, channel_id, reminder_hour, active_days)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(group_slug) DO UPDATE SET
       channel_id = excluded.channel_id,
       reminder_hour = excluded.reminder_hour,
       active_days = excluded.active_days`
  )
    .bind(group_slug, channel_id, reminder_hour ?? 9, active_days ?? 3)
    .run();
  return c.json({ ok: true });
});

app.get("/admin/channels", async (c) => {
  const secret = c.req.header("Authorization");
  if (secret !== `Bearer ${c.env.WEBHOOK_SECRET}`) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const channels = await c.env.DB.prepare("SELECT * FROM slack_channels").all();
  return c.json({ channels: channels.results });
});

app.post("/admin/trigger-reminder", async (c) => {
  const secret = c.req.header("Authorization");
  if (secret !== `Bearer ${c.env.WEBHOOK_SECRET}`) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  await handleCron(c.env);
  return c.json({ ok: true });
});

// ─────────────────────────────────────────────
// OAUTH: Install & Callback
// ─────────────────────────────────────────────

app.get("/slack/install", (c) => {
  const origin = new URL(c.req.url).origin;
  const params = new URLSearchParams({
    client_id: c.env.SLACK_CLIENT_ID,
    scope: "chat:write,commands",
    redirect_uri: `${origin}/slack/oauth/callback`,
  });
  return c.redirect(`https://slack.com/oauth/v2/authorize?${params}`);
});

app.get("/slack/oauth/callback", async (c) => {
  const code = c.req.query("code");
  const error = c.req.query("error");

  if (error || !code) {
    return c.html(oauthResultHtml(false, error || "No code provided"));
  }

  const origin = new URL(c.req.url).origin;
  const redirectUri = `${origin}/slack/oauth/callback`;

  const res = await fetch("https://slack.com/api/oauth.v2.access", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: c.env.SLACK_CLIENT_ID,
      client_secret: c.env.SLACK_CLIENT_SECRET,
      code,
      redirect_uri: redirectUri,
    }),
  });

  const data = await res.json() as any;

  if (!data.ok) {
    console.error("OAuth error:", data.error);
    return c.html(oauthResultHtml(false, data.error));
  }

  const teamId = data.team?.id as string;
  const teamName = data.team?.name as string;
  const botToken = data.access_token as string;

  await c.env.DB.prepare(
    `INSERT INTO slack_installations (team_id, team_name, bot_token)
     VALUES (?, ?, ?)
     ON CONFLICT(team_id) DO UPDATE SET bot_token = excluded.bot_token, team_name = excluded.team_name`
  )
    .bind(teamId, teamName, botToken)
    .run();

  console.log(`Installed to workspace: ${teamName} (${teamId})`);
  return c.html(oauthResultHtml(true, teamName));
});

function oauthResultHtml(success: boolean, detail: string): string {
  if (success) {
    return `<!DOCTYPE html><html><head><title>TimeGuessr Bot Installed</title>
<style>body{font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f8f9fa}
.card{background:#fff;border-radius:12px;padding:40px;text-align:center;box-shadow:0 2px 16px rgba(0,0,0,.1);max-width:400px}</style></head>
<body><div class="card">
<div style="font-size:48px">🗺️</div>
<h2 style="color:#1a1a1a">TimeGuessr Bot Installed!</h2>
<p style="color:#555">Successfully connected to <strong>${detail}</strong>.</p>
<p style="color:#555">Head to your Slack workspace and run <code>/timeguessr connect &lt;group-code&gt;</code> to link a channel.</p>
</div></body></html>`;
  }
  return `<!DOCTYPE html><html><head><title>Installation Failed</title>
<style>body{font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#f8f9fa}
.card{background:#fff;border-radius:12px;padding:40px;text-align:center;box-shadow:0 2px 16px rgba(0,0,0,.1);max-width:400px}</style></head>
<body><div class="card">
<div style="font-size:48px">❌</div>
<h2 style="color:#1a1a1a">Installation Failed</h2>
<p style="color:#555">Error: <code>${detail}</code></p>
<p style="color:#555">Please try again or contact support.</p>
</div></body></html>`;
}

// Health check
app.get("/", (c) =>
  c.json({ service: "timeguessr-slack", status: "ok" })
);

// ─── Export ───

export default {
  fetch: app.fetch,
  async scheduled(event: ScheduledEvent, env: Bindings, ctx: ExecutionContext) {
    ctx.waitUntil(handleCron(env));
  },
};
