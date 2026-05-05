export async function postMessage(
  token: string,
  channel: string,
  text: string,
  blocks?: any[]
): Promise<boolean> {
  const body: any = { channel, text };
  if (blocks) body.blocks = blocks;

  const res = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = await res.json() as any;
  if (!data.ok) {
    console.error("Slack API error:", data.error);
  }
  return data.ok;
}

// Build Slack Block Kit blocks for rich messages
export function markdownSection(text: string) {
  return {
    type: "section",
    text: { type: "mrkdwn", text },
  };
}

export function divider() {
  return { type: "divider" };
}

export function context(text: string) {
  return {
    type: "context",
    elements: [{ type: "mrkdwn", text }],
  };
}

export function header(text: string) {
  return {
    type: "header",
    text: { type: "plain_text", text, emoji: true },
  };
}
