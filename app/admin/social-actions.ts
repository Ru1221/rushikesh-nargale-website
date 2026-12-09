"use server";
import { redirect } from "next/navigation";
import { q } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { accounts } from "@/lib/social/store";
import { publishDue } from "@/lib/social/publish";
import { cardPath } from "@/lib/social/card";
import { absUrl } from "@/lib/helpers";

/** Where to go back to: the old admin page or the new Social panel. */
const to = (fd: FormData | undefined, extra = "") => {
  const b = String(fd?.get("back") || "");
  const base = /^\/(social|admin\/social)(\/[a-z]+)?$/.test(b) ? b : "/admin/social";
  return extra ? `${base}?${extra}` : base;
};

const safe = (u: string) => (/^(https:\/\/|\/media\/\d+$)/.test(u) ? u : "");

export async function createPost(fd: FormData) {
  await requireAdmin();
  const body = String(fd.get("body") || "").trim().slice(0, 3000);
  const known = new Set((await accounts()).map((a) => a.id));
  const targets = fd.getAll("target").map(Number).filter((n) => known.has(n));
  let image = safe(String(fd.get("image") || "").trim());
  const video = safe(String(fd.get("video") || "").trim());
  // No picture or video chosen: make a branded picture from the text (free, no outside service).
  if (!image && !video && fd.get("autoimage")) image = absUrl(cardPath(body));
  const link = String(fd.get("link") || "").trim();
  if (!body) redirect(to(fd, "error=write-the-post-text"));
  if (!targets.length) redirect(to(fd, "error=choose-at-least-one-account"));
  const mode = String(fd.get("mode") || "now");
  let when = new Date();
  if (mode === "schedule") {
    const raw = String(fd.get("when") || "");
    const t = new Date(`${raw}:00+05:30`); // the form is filled in Indian time
    if (!raw || Number.isNaN(t.getTime())) redirect(to(fd, "error=choose-a-date-and-time"));
    when = t;
  }
  await q(
    "insert into social_posts (body, media_url, media_kind, link_url, targets, status, scheduled_at) values ($1,$2,$3,$4,$5,'scheduled',$6)",
    [body, video || image, video ? "video" : image ? "image" : "", /^https:\/\//.test(link) ? link : "", JSON.stringify(targets), when],
  );
  if (mode !== "schedule") void publishDue();
  redirect(to(fd, mode === "schedule" ? "scheduled=1" : "sent=1"));
}

export async function retryPost(id: number, fd?: FormData) {
  await requireAdmin();
  await q("update social_posts set status='scheduled', scheduled_at=now(), results='[]' where id=$1 and status in ('failed','partial')", [id]);
  void publishDue();
  redirect(to(fd, "sent=1"));
}

export async function deletePost(id: number, fd?: FormData) {
  await requireAdmin();
  await q("delete from social_posts where id=$1 and status in ('scheduled','failed','partial','published')", [id]);
  redirect(to(fd));
}

export async function disconnect(id: number, fd?: FormData) {
  await requireAdmin();
  await q("delete from social_accounts where id=$1", [id]);
  redirect(to(fd));
}

const NOTES: Record<string, string> = {
  LinkedIn: "a professional LinkedIn post, 600-1200 characters, a short hook line first, short paragraphs, 3 relevant hashtags at the end, a few emojis",
  Instagram: "an Instagram caption, a hook line first, short paragraphs, a clear one-line ask, exactly 3 hashtags at the end, a few emojis, no links",
  Facebook: "a friendly Facebook page post, 400-700 characters, a few emojis, a clear one-line ask",
};

/** Drafts the post text with Gemini when GEMINI_API_KEY is set, otherwise from a simple template. */
export async function aiDraft(topic: string, network: string, language: string): Promise<string> {
  await requireAdmin();
  const subject = topic.trim().slice(0, 300) || "how AI agents can take repetitive work off a team";
  const key = process.env.GEMINI_API_KEY;
  if (key) {
    try {
      const prompt = [
        `Write ${NOTES[network] || NOTES.LinkedIn}.`,
        `Language: ${language}.`,
        `Business: RushiTech.AI, a Pune-based AI automation and software integration company led by Rushikesh Nargale.`,
        `Topic: ${subject}.`,
        "Rules: be honest and specific. Never invent clients, results, reviews, numbers or awards. If you show an example, call it an example or a demo. End with one clear call to action (send a message or book a consultation).",
        "Return only the post text.",
      ].join("\n");
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(process.env.GEMINI_MODEL || "gemini-2.0-flash")}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 700, temperature: 0.7 } }),
        signal: AbortSignal.timeout(20_000),
      });
      const text = String((await res.json())?.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();
      if (text) return text.slice(0, 3000);
    } catch {}
  }
  return language === "Hindi"
    ? `${subject} 🤖\n\nRushiTech.AI में हम बार-बार होने वाले काम को AI एजेंट से आसान बनाते हैं। आपकी टीम का कौन-सा काम सबसे ज़्यादा समय लेता है? ⏳\n\nDM करें या कंसल्टेशन बुक करें 💬\n\n#AIAutomation #BusinessAutomation #AIAgents`
    : `${subject} 🤖\n\nAt RushiTech.AI we help teams take repetitive work off their plate with AI agents and connected tools. Which task takes your team the most time? ⏳\n\nSend us a message or book a consultation 💬\n\n#AIAutomation #BusinessAutomation #AIAgents`;
}

/** A week of post ideas (Gemini when a key is set, otherwise a fixed honest list). */
export async function aiIdeas(focus: string, language: string): Promise<string[]> {
  await requireAdmin();
  const subject = focus.trim().slice(0, 200) || "AI automation for small and mid-size businesses";
  const key = process.env.GEMINI_API_KEY;
  if (key) {
    try {
      const prompt = [
        `Give 7 post ideas for one week for RushiTech.AI (Pune, AI automation and software integration). Focus: ${subject}. Language: ${language}.`,
        "One idea per line, each a short title plus a few words on the angle. No numbering, no bullets, no invented clients, results or numbers. Mix education, behind-the-scenes, a demo and a call to action.",
      ].join("\n");
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(process.env.GEMINI_MODEL || "gemini-2.0-flash")}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 600, temperature: 0.8 } }),
        signal: AbortSignal.timeout(20_000),
      });
      const text = String((await res.json())?.candidates?.[0]?.content?.parts?.[0]?.text || "");
      const lines = text.split("\n").map((l) => l.replace(/^[\s\-*\d.)]+/, "").trim()).filter(Boolean).slice(0, 7);
      if (lines.length >= 3) return lines;
    } catch {}
  }
  return [
    "Monday: One repetitive task your team can hand to an AI agent",
    "Tuesday: Behind the scenes, how our AI Digital Office is built (concept demo)",
    "Wednesday: How lead capture can feed a CRM automatically",
    "Thursday: Myth or fact, does automation replace people?",
    "Friday: A 30-second demo reel of the AI Office",
    "Saturday: A question for founders, which task eats your week?",
    "Sunday: Book a free consultation, what to expect",
  ];
}
