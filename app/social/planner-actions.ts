"use server";
import { redirect } from "next/navigation";
import { q } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { accounts } from "@/lib/social/store";
import { companyContext, saveCompany, DEFAULT_COMPANY } from "@/lib/social/company";
import { researchTopic, rivalStats, type Rival } from "@/lib/social/research";
import { cardPath } from "@/lib/social/card";
import { absUrl } from "@/lib/helpers";

export async function saveCompanyAction(fd: FormData) {
  await requireAdmin();
  const c: Record<string, string> = {};
  for (const k of Object.keys(DEFAULT_COMPANY)) c[k] = String(fd.get(k) || "");
  await saveCompany(c);
  redirect("/social/company?done=Saved");
}

export async function runResearch(topic: string) {
  await requireAdmin();
  return researchTopic(topic);
}

export async function checkRival(handle: string): Promise<Rival> {
  await requireAdmin();
  return rivalStats(handle.replace(/^@/, ""));
}

export async function addCompetitor(fd: FormData) {
  await requireAdmin();
  const h = String(fd.get("handle") || "").replace(/^@/, "").replace(/[^\w.]/g, "").slice(0, 40);
  if (h) await q("insert into social_competitors (handle) values ($1) on conflict do nothing", [h]);
  redirect("/social/research");
}

export async function removeCompetitor(id: number) {
  await requireAdmin();
  await q("delete from social_competitors where id=$1", [id]);
  redirect("/social/research");
}

const FALLBACK = [
  "One repetitive task your team can hand to an AI agent this week.",
  "Behind the scenes: how our AI Digital Office is built (concept demo).",
  "How a website enquiry can reach your CRM and your follow-up list automatically.",
  "Myth or fact: does automation replace people? (No, it removes boring work.)",
  "A 30-second look at the AI Office, spin it in 360°.",
  "A question for founders: which task eats most of your week?",
  "Book a free consultation: what to expect in the first 15 minutes.",
];

/** Times of day (IST hours) that suit posting. */
const slots = (hours: number[]) => (hours.length ? hours : [10, 13, 19]);

/** Writes a week of posts as drafts. Nothing is published until you approve each one. */
export async function planWeek(fd: FormData) {
  await requireAdmin();
  const focus = String(fd.get("focus") || "").slice(0, 200) || "AI automation and lead generation for small businesses";
  const hours = String(fd.get("hours") || "").split(",").map(Number).filter((n) => n >= 0 && n < 24);
  const accs = await accounts();
  if (!accs.length) redirect("/social/scheduler?error=Connect+an+account+first");
  let bodies: string[] = [];
  const key = process.env.GEMINI_API_KEY;
  if (key) {
    try {
      const prompt = [
        await companyContext(),
        `Write 7 different social media posts, one per day for a week. Focus: ${focus}.`,
        "Mix: education, a demo, behind the scenes, a question, a myth or fact, and a clear call to action. Each 250 to 600 characters, a hook line first, a few emojis, the usual hashtags at the end.",
        'Return only JSON: ["post 1 text", "post 2 text", ...] with exactly 7 strings.',
      ].join("\n");
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(process.env.GEMINI_MODEL || "gemini-2.5-flash")}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 3500, temperature: 0.8, responseMimeType: "application/json" } }),
        signal: AbortSignal.timeout(45_000),
      });
      const t = String((await r.json())?.candidates?.[0]?.content?.parts?.[0]?.text || "");
      const arr = JSON.parse(t.replace(/^```json|```$/g, "").trim());
      if (Array.isArray(arr)) bodies = arr.map((x) => String(x).slice(0, 2800)).filter(Boolean).slice(0, 7);
    } catch {}
  }
  if (bodies.length < 7) {
    const c = await companyContext();
    const tag = (c.match(/Usual hashtags: (.*)/) || [])[1] || "#AIAutomation";
    bodies = FALLBACK.map((f) => `${f}\n\nAt RushiTech.AI we help teams take repetitive work off their plate with AI agents.\n\nSend us a message or book a consultation.\n\n${tag}`);
  }
  const hs = slots(hours);
  const targets = JSON.stringify(accs.map((a) => a.id));
  for (let i = 0; i < 7; i++) {
    const day = new Date(Date.now() + (i + 1) * 86400_000 + 5.5 * 3600_000);
    const ymd = day.toISOString().slice(0, 10);
    const hh = String(hs[i % hs.length]).padStart(2, "0");
    const when = new Date(`${ymd}T${hh}:00:00+05:30`);
    await q(
      "insert into social_posts (body, media_url, media_kind, link_url, targets, status, scheduled_at) values ($1,$2,'image','',$3,'draft',$4)",
      [bodies[i], absUrl(cardPath(bodies[i])), targets, when],
    );
  }
  redirect("/social/scheduler?done=7+drafts+are+ready.+Read+them+and+press+Approve");
}

export async function approvePost(id: number) {
  await requireAdmin();
  await q("update social_posts set status='scheduled' where id=$1 and status='draft'", [id]);
  redirect("/social/scheduler?done=Approved.+It+will+go+out+at+the+set+time");
}

export async function approveAll() {
  await requireAdmin();
  await q("update social_posts set status='scheduled' where status='draft' and scheduled_at > now()");
  redirect("/social/scheduler?done=All+drafts+approved");
}

export async function editDraft(id: number, fd: FormData) {
  await requireAdmin();
  const body = String(fd.get("body") || "").trim().slice(0, 3000);
  const when = String(fd.get("when") || "");
  const t = when ? new Date(`${when}:00+05:30`) : null;
  if (body) await q("update social_posts set body=$2, scheduled_at=coalesce($3, scheduled_at) where id=$1 and status='draft'", [id, body, t && !Number.isNaN(t.getTime()) ? t : null]);
  redirect("/social/scheduler?done=Draft+saved");
}
