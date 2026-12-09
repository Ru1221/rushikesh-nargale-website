import { q } from "../db";
import { accounts, tokenOf } from "./store";
import { companyContext } from "./company";

const GRAPH = "https://graph.facebook.com/v21.0";
const MODEL = () => process.env.GEMINI_MODEL || "gemini-2.5-flash";

async function gemini(prompt: string, search = false): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return "";
  const body: Record<string, unknown> = { contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 1800, temperature: 0.6 } };
  if (search) body.tools = [{ google_search: {} }];
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL())}:generateContent`, {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(body), signal: AbortSignal.timeout(40_000),
    });
    const j = await r.json();
    return String(j?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("") || "").trim();
  } catch { return ""; }
}

/** Topic research for the company: angles, hashtags, audience questions. Uses Google Search through Gemini when available. */
export async function researchTopic(topic: string): Promise<{ text: string; live: boolean }> {
  const ctx = await companyContext();
  const prompt = [
    ctx,
    `Research this topic for social media content: "${topic.slice(0, 200) || "AI automation for small businesses in India"}".`,
    "Give these sections with short bullet points, plain words:",
    "1. What people are talking about now (3 points)",
    "2. Questions the audience asks (5)",
    "3. Post angles that would work for this company (5)",
    "4. Best hashtags (8, mix of big and niche)",
    "5. Best format for each angle (reel, carousel, text, poll)",
    "Do not invent statistics or company names. If you are unsure, say so.",
  ].join("\n");
  let text = await gemini(prompt, true);
  let live = !!text;
  if (!text) text = await gemini(prompt, false);
  if (!text) {
    return { live: false, text: "Gemini is not available right now, so here is a starter list.\n\n1. What people talk about\n- AI agents replacing repetitive tasks\n- Using WhatsApp and CRM together\n\n2. Questions\n- How much does automation cost?\n- Will AI replace my staff?\n- Where do I start?\n\n3. Angles\n- One task you can automate this week\n- A demo of the AI Office\n- Myth or fact posts\n\n4. Hashtags\n#AIAutomation #BusinessAutomation #AIAgents #SmallBusinessIndia #Automation #CRM #Pune #Startup" };
  }
  return { text, live };
}

export interface Rival { handle: string; ok: boolean; error?: string; followers?: number; posts?: number; avgLikes?: number; avgComments?: number; best?: { caption: string; likes: number; url: string }; recent?: number }

/** Public numbers of another business Instagram account, through the official business discovery feature. */
export async function rivalStats(handle: string): Promise<Rival> {
  const ig = (await accounts()).find((a) => a.provider === "instagram");
  if (!ig) return { handle, ok: false, error: "Connect Instagram first." };
  const t = await tokenOf(ig.id);
  if (!t) return { handle, ok: false, error: "Instagram not found." };
  try {
    const fields = `business_discovery.username(${handle.replace(/[^\w.]/g, "")}){followers_count,media_count,media.limit(25){like_count,comments_count,caption,permalink,timestamp}}`;
    const j = await (await fetch(`${GRAPH}/${t.externalId}?${new URLSearchParams({ fields, access_token: t.token })}`, { signal: AbortSignal.timeout(20_000) })).json();
    if (j.error) return { handle, ok: false, error: /Cannot find|not found|business|creator/i.test(String(j.error.message)) ? "Only business or creator accounts can be checked." : String(j.error.message).slice(0, 140) };
    const d = j.business_discovery;
    const media: any[] = d?.media?.data || [];
    const avg = (f: string) => (media.length ? Math.round(media.reduce((a, m) => a + (m[f] || 0), 0) / media.length) : 0);
    const best = [...media].sort((a, b) => (b.like_count || 0) - (a.like_count || 0))[0];
    const month = Date.now() - 30 * 86400_000;
    return {
      handle, ok: true, followers: d?.followers_count, posts: d?.media_count, avgLikes: avg("like_count"), avgComments: avg("comments_count"),
      best: best ? { caption: String(best.caption || "").slice(0, 120), likes: best.like_count || 0, url: best.permalink } : undefined,
      recent: media.filter((m) => +new Date(m.timestamp) > month).length,
    };
  } catch (e) {
    return { handle, ok: false, error: String((e as Error).message).slice(0, 140) };
  }
}

export const competitors = () => q<{ id: number; handle: string }>("select id, handle from social_competitors order by id");
