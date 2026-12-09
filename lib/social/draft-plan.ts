import { absUrl } from "../helpers";
import { cardPath } from "./card";
import { companyContext, getCompany } from "./company";

export const DEFAULT_FOCUS = "AI automation and lead generation for small businesses";
const IDEAS = [
  "Start by listing the manual steps your team repeats each week. Pick one with a clear input and a clear owner.",
  "Try a demo workflow where a website enquiry creates a CRM record and queues a follow-up.",
  "Before connecting another tool, check which information your team enters twice. That is often the best place to begin.",
  "Myth: you need to automate a whole department to see progress. A clear handoff between two tasks is a good first project.",
  "Give your team a way to review exceptions. An automation is more helpful when people can see what needs their attention.",
  "Which recurring task takes the most time in your team? Start with the one your team can explain in three steps.",
  "During an automation consultation, bring one example of the work, the tools involved and what a successful outcome looks like.",
];

export async function writeDraftPlan(focus: string, count: number) {
  const key = process.env.GEMINI_API_KEY;
  if (key) {
    try {
      const prompt = [
        await companyContext(),
        `Write ${count} different social media captions focused on: ${focus}.`,
        "Mix practical advice, a clearly labelled demo, a question, and a call to action. Keep each caption between 250 and 600 characters.",
        `Return a JSON array containing exactly ${count} nonempty strings.`,
      ].join("\n");
      const model = encodeURIComponent(process.env.GEMINI_MODEL || "gemini-2.5-flash");
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 3500, temperature: 0.8, responseMimeType: "application/json" },
        }),
        signal: AbortSignal.timeout(45_000),
      });
      const result = await response.json();
      const text = result?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (response.ok && typeof text === "string") {
        const parsed: unknown = JSON.parse(text.trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/g, ""));
        if (Array.isArray(parsed) && parsed.length === count && parsed.every((entry) => typeof entry === "string" && entry.trim())) {
          return { source: "ai", bodies: parsed.map((entry: string) => entry.trim().slice(0, 2800)) } as const;
        }
      }
    } catch {
      // A provider outage still leaves the editor with reviewable drafts.
    }
  }
  const { name, cta, hashtags } = await getCompany();
  return {
    source: "template",
    bodies: Array.from({ length: count }, (_, index) => [focus, IDEAS[Math.floor(index * IDEAS.length / count)], cta || name, hashtags].filter(Boolean).join("\n\n")),
  } as const;
}

export function draftRows(bodies: string[], days: string[], hours: number[]) {
  return bodies.map((body, i) => ({
    body,
    media_url: absUrl(cardPath(body)),
    scheduled_at: new Date(`${days[i]}T${String(hours[i % hours.length]).padStart(2, "0")}:00:00+05:30`).toISOString(),
  }));
}

export const DRAFT_COLUMNS = "body, media_url, media_kind, targets, status, scheduled_at";
export const DRAFT_ROWS = "d.body, d.media_url, 'image', $2::jsonb, 'draft', d.scheduled_at";
export const DRAFT_RECORDSET = "jsonb_to_recordset($1::jsonb) as d(body text, media_url text, scheduled_at timestamptz)";
