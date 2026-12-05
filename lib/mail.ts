type Mail = { to: string | string[]; subject: string; text: string; replyTo?: string };
export type MailStatus = "sent" | "not_configured" | "failed";

/**
 * Sends email through your Google Apps Script (scripts/google-mail) when MAIL_SCRIPT_URL and
 * MAIL_SCRIPT_SECRET are set, otherwise through Resend when RESEND_API_KEY and MAIL_FROM are set.
 * Returns a status string; never throws.
 */
export async function sendMail(opts: Mail): Promise<MailStatus> {
  const script = process.env.MAIL_SCRIPT_URL;
  const secret = process.env.MAIL_SCRIPT_SECRET;
  try {
    if (script && secret) {
      const res = await fetch(script, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret, ...opts }),
        signal: AbortSignal.timeout(15000),
      });
      // the script answers 200 even when it refuses, so read what it says
      const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (res.ok && body?.ok) return "sent";
      console.error("Mail script did not send:", res.status, body?.error || "unexpected answer");
      return "failed";
    }
    const key = process.env.RESEND_API_KEY;
    const from = process.env.MAIL_FROM;
    if (!key || !from) return "not_configured";
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: opts.to, subject: opts.subject, text: opts.text, reply_to: opts.replyTo }),
      signal: AbortSignal.timeout(15000),
    });
    return res.ok ? "sent" : "failed";
  } catch (e) {
    console.error("Mail could not be sent:", e);
    return "failed";
  }
}
