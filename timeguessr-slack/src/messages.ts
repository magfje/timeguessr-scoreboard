// ─── DAILY REMINDERS ───

const REMINDERS = [
  "🌍 The daily TimeGuessr is live! Where in the world (and when) will today take you?",
  "📍 New day, new pins to drop. Today's TimeGuessr daily is waiting!",
  "🕰️ Time and place — can you nail both? Today's daily is up!",
  "🗺️ Dust off your atlas brain, the daily TimeGuessr awaits.",
  "📸 Five photos. Five guesses. How well do you know the world? Daily is live!",
  "🎯 Think you can beat yesterday's scores? Today's TimeGuessr daily is ready.",
  "🌏 Your daily dose of geographic humiliation is served. TimeGuessr time!",
  "⏰ The clock is ticking — today's TimeGuessr daily won't play itself!",
  "🧭 North, south, east, west — prove you know best. Daily is up!",
  "📍 Plot twist: you might actually recognize today's photos. Only one way to find out...",
];

export function getReminder(): string {
  return REMINDERS[Math.floor(Math.random() * REMINDERS.length)];
}

// ─── SCORE SUBMITTED (no score reveal) ───

const SUBMIT_TEMPLATES = [
  (name: string) => `🎯 *${name}* just dropped their pins on today's daily! No peeking...`,
  (name: string) => `📍 *${name}* has submitted! Are they sweating or smiling? You'll find out soon.`,
  (name: string) => `🗺️ *${name}* locked in their guesses. The confidence is radiating.`,
  (name: string) => `🕵️ *${name}* has entered the chat (and submitted their score). Poker face activated.`,
  (name: string) => `📸 *${name}* says they're done. The vibes are... mysterious.`,
  (name: string) => `🌍 *${name}* just submitted. They're either celebrating or crying. No way to tell.`,
  (name: string) => `🎲 *${name}* has rolled the dice on today's daily. Results sealed.`,
  (name: string) => `📍 Another one bites the dust — *${name}* is in!`,
  (name: string) => `🧭 *${name}* claims they nailed it. We'll see about that...`,
  (name: string) => `🗺️ *${name}* submitted with suspicious speed. Either genius or reckless.`,
];

// Hint at performance without revealing score
const SCORE_HINTS_GOOD = [
  "They seem... unreasonably cheerful.",
  "Rumor has it they're already celebrating.",
  "The smug energy is palpable.",
  "Sources say they might've gone off today.",
  "Word on the street: they're feeling good.",
];

const SCORE_HINTS_MID = [
  "The energy is... neutral.",
  "A solid showing? A disaster? Impossible to say.",
  "They're being suspiciously quiet about it.",
  "No celebrations, no tears. Make of that what you will.",
  "Respectable? Questionable? Only time will tell.",
];

const SCORE_HINTS_BAD = [
  "They've gone suspiciously quiet.",
  "Let's just say the atlas is getting a workout tonight.",
  "No comment from their camp. Draw your own conclusions.",
  "They mumbled something about 'unfair photos' and walked away.",
  "Geography was never their strong suit anyway, right?",
];

export function getSubmitMessage(name: string, totalScore: number): string {
  const template =
    SUBMIT_TEMPLATES[Math.floor(Math.random() * SUBMIT_TEMPLATES.length)];
  const base = template(name);

  // Add a vague hint based on score (out of 50,000 max)
  let hints: string[];
  if (totalScore >= 42000) {
    hints = SCORE_HINTS_GOOD;
  } else if (totalScore >= 32000) {
    hints = SCORE_HINTS_MID;
  } else {
    hints = SCORE_HINTS_BAD;
  }

  const hint = hints[Math.floor(Math.random() * hints.length)];
  return `${base}\n> _${hint}_`;
}

// ─── WAITING STATUS ───

export function getWaitingMessage(
  submitted: string[],
  waiting: string[]
): string {
  const submittedStr = submitted.map((n) => `~${n}~`).join(", ");
  const waitingStr = waiting.map((n) => `*${n}*`).join(", ");

  const waitingMsgs = [
    `Still waiting on: ${waitingStr}`,
    `${waitingStr} — we're all watching. No pressure.`,
    `The leaderboard is hungry. Feeding time, ${waitingStr}?`,
    `${waitingStr} still haven't played. Cowardice or strategy?`,
  ];

  return waitingMsgs[Math.floor(Math.random() * waitingMsgs.length)];
}

// ─── ALL SUBMITTED — SCOREBOARD ───

const SCOREBOARD_INTROS = [
  "🏆 Everyone's in! Here's how it went down:",
  "📊 All scores are in! The results are... interesting.",
  "🎯 The people have spoken (with their pins). Today's standings:",
  "🗺️ All guesses locked. Let's see who actually knows geography:",
  "🏅 The daily is done! Here's the damage report:",
];

export function getScoreboardIntro(): string {
  return SCOREBOARD_INTROS[
    Math.floor(Math.random() * SCOREBOARD_INTROS.length)
  ];
}

const WIN_COMMENTS = [
  "Absolute unit.",
  "The chosen one.",
  "Geographic supremacy.",
  "Bow down.",
  "They can't keep getting away with this.",
  "Today's atlas was clearly written by them.",
];

const WIN_TIE_COMMENTS = [
  "Sharing is caring.",
  "Great minds think alike.",
  "They planned this.",
  "Suspicious. Very suspicious.",
  "The atlas has two favourites today.",
];

const LAST_COMMENTS = [
  "Better luck tomorrow.",
  "The atlas sends its regards.",
  "It's about the journey, not the destination. Right?",
  "Participation trophy incoming.",
  "At least they played!",
  "The world is big. It's not their fault.",
];

interface PlayerScore {
  name: string;
  total_score: number;
}

export function buildScoreboard(
  dailyNumber: number,
  players: PlayerScore[],
  scoreboardUrl: string
): { text: string; blocks: any[] } {
  if (players.length === 0) {
    return {
      text: `TimeGuessr Daily #${dailyNumber} — no scores yet.`,
      blocks: [],
    };
  }

  const sorted = [...players].sort((a, b) => b.total_score - a.total_score);

  // Assign ranks with tie support (rank = number of players with a strictly higher score)
  const withRanks = sorted.map((p) => ({
    ...p,
    rank: sorted.filter((x) => x.total_score > p.total_score).length,
  }));

  // Plain text fallback
  const text =
    `TimeGuessr Daily #${dailyNumber} Results\n` +
    withRanks
      .map((p) => `${p.rank + 1}. ${p.name}: ${p.total_score.toLocaleString()}`)
      .join("\n");

  const intro = getScoreboardIntro();

  // Aligned score table in a code block for consistent monospace rendering
  const maxNameLen = Math.max(...sorted.map((p) => p.name.length), 4);
  const tableLines = withRanks.map((p) => {
    const rankLabel = `#${p.rank + 1}`.padEnd(3);
    const paddedName = p.name.padEnd(maxNameLen);
    const bar = scoreBar(p.total_score);
    const score = p.total_score.toLocaleString().padStart(7);
    return `${rankLabel}  ${paddedName}  ${bar}  ${score}`;
  });
  const tableBlock = "```\n" + tableLines.join("\n") + "\n```";

  // Commentary
  const winners = withRanks.filter((p) => p.rank === 0);
  const maxRank = Math.max(...withRanks.map((p) => p.rank));
  const losers = withRanks.filter((p) => p.rank === maxRank);
  const allTied = winners.length === sorted.length;

  let commentary = "";

  if (sorted.length >= 2 && !allTied) {
    const isTieAtTop = winners.length > 1;
    const winComment = isTieAtTop
      ? WIN_TIE_COMMENTS[Math.floor(Math.random() * WIN_TIE_COMMENTS.length)]
      : WIN_COMMENTS[Math.floor(Math.random() * WIN_COMMENTS.length)];

    if (isTieAtTop) {
      const winnerNames = winners.map((p) => `*${p.name}*`).join(" & ");
      commentary += `👑 ${winnerNames} share the crown! _${winComment}_`;
    } else {
      commentary += `👑 *${winners[0].name}* takes the crown! _${winComment}_`;
      const secondScore = withRanks.find((p) => p.rank === 1)?.total_score ?? 0;
      const gap = winners[0].total_score - secondScore;
      if (gap > 5000) {
        commentary += ` Won by *${gap.toLocaleString()}* points — not even close.`;
      } else if (gap > 0 && gap < 500) {
        commentary += ` Only *${gap.toLocaleString()}* points ahead — nail-biter!`;
      }
    }

    if (sorted.length >= 3) {
      const lastComment =
        LAST_COMMENTS[Math.floor(Math.random() * LAST_COMMENTS.length)];
      if (losers.length === 1) {
        commentary += `\n😅 *${losers[0].name}* — _${lastComment}_`;
      } else {
        const loserNames = losers.map((p) => `*${p.name}*`).join(" & ");
        commentary += `\n😅 ${loserNames} — _${lastComment}_`;
      }
    }
  } else if (allTied && sorted.length >= 2) {
    commentary = `🤝 Everyone tied! _${WIN_TIE_COMMENTS[Math.floor(Math.random() * WIN_TIE_COMMENTS.length)]}_`;
  }

  const blocks: any[] = [
    {
      type: "header",
      text: { type: "plain_text", text: `🗺️ Daily #${dailyNumber} Results`, emoji: true },
    },
    { type: "divider" },
    {
      type: "section",
      text: { type: "mrkdwn", text: `${intro}\n\n${tableBlock}` },
    },
    ...(commentary
      ? [{ type: "section", text: { type: "mrkdwn", text: commentary } }]
      : []),
    { type: "divider" },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: `<${scoreboardUrl}|📍 View interactive map & details>`,
      },
    },
  ];

  return { text, blocks };
}

function scoreBar(score: number): string {
  const max = 50000;
  const filled = Math.round((score / max) * 10);
  return "█".repeat(filled) + "░".repeat(10 - filled);
}
