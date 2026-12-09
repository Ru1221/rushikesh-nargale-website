import { tokenOf } from "./store";

const GRAPH = "https://graph.facebook.com/v21.0";

export interface PostStat {
  id: string; network: "facebook" | "instagram"; when: string; text: string; url: string; image: string;
  likes: number; comments: number; shares: number; saves: number; reach: number | null; views: number | null;
  engagement: number; score: number; viral: boolean; top: boolean;
}
export interface Insights { posts: PostStat[]; notes: string[]; daily: { day: string; reach: number }[] }

const cache = new Map<string, { at: number; v: Insights }>();
const TTL = 10 * 60_000;

async function get(path: string, params: Record<string, string>) {
  const res = await fetch(`${GRAPH}/${path}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(20_000) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(String(j?.error?.message || res.statusText).slice(0, 200));
  return j;
}

/** First number found for a metric name in an insights response. */
function metric(j: any, name: string): number | null {
  const row = (j?.data || []).find((d: any) => d.name === name);
  if (!row) return null;
  const v = row.values?.[0]?.value ?? row.total_value?.value;
  return typeof v === "number" ? v : null;
}

async function fbDaily(id: string, token: string): Promise<{ day: string; reach: number }[]> {
  const until = Math.floor(Date.now() / 1000);
  for (const m of ["page_media_view", "page_impressions_unique", "page_post_engagements"]) {
    try {
      const ins = await get(`${id}/insights`, { metric: m, period: "day", since: String(until - 29 * 86400), until: String(until), access_token: token });
      const vals = (ins.data?.[0]?.values || []).map((v: any) => ({ day: String(v.end_time).slice(0, 10), reach: Number(v.value) || 0 }));
      if (vals.length) return vals;
    } catch {}
  }
  return [];
}

async function facebook(id: string, token: string, notes: string[]): Promise<PostStat[]> {
  const j = await get(`${id}/posts`, {
    fields: "id,message,created_time,permalink_url,full_picture,shares,reactions.summary(true).limit(0),comments.summary(true).limit(0)",
    limit: "25", access_token: token,
  });
  let noInsights = false;
  const out: PostStat[] = [];
  for (const p of j.data || []) {
    const likes = p.reactions?.summary?.total_count || 0;
    const comments = p.comments?.summary?.total_count || 0;
    const shares = p.shares?.count || 0;
    let reach: number | null = null;
    let views: number | null = null;
    if (!noInsights) {
      for (const m of ["post_impressions_unique", "post_media_view"]) {
        try {
          const ins = await get(`${p.id}/insights`, { metric: m, access_token: token });
          const v = metric(ins, m);
          if (m === "post_impressions_unique") reach = v; else views = v;
          if (v !== null) break;
        } catch (e) {
          if (/permission|\(#10\)|\(#200\)|OAuth/i.test(String((e as Error).message))) { noInsights = true; break; }
        }
      }
    }
    out.push({ id: p.id, network: "facebook", when: p.created_time, text: p.message || "", url: p.permalink_url || "", image: p.full_picture || "", likes, comments, shares, saves: 0, reach, views, engagement: likes + comments + shares, score: 0, viral: false, top: false });
  }
  if (noInsights) notes.push("Facebook reach needs the insights permission. Likes, comments and shares are shown. Use Connect again on the Accounts page after the permission is added.");
  return out;
}

async function instagram(id: string, token: string, notes: string[]): Promise<{ posts: PostStat[]; daily: { day: string; reach: number }[] }> {
  const j = await get(`${id}/media`, { fields: "id,caption,media_type,permalink,timestamp,like_count,comments_count,media_url,thumbnail_url", limit: "25", access_token: token });
  let noInsights = false;
  const posts: PostStat[] = [];
  for (const m of j.data || []) {
    const likes = m.like_count || 0;
    const comments = m.comments_count || 0;
    let reach: number | null = null, views: number | null = null, saves = 0, shares = 0;
    if (!noInsights) {
      try {
        const ins = await get(`${m.id}/insights`, { metric: "reach,saved,shares,views", access_token: token });
        reach = metric(ins, "reach"); views = metric(ins, "views"); saves = metric(ins, "saved") || 0; shares = metric(ins, "shares") || 0;
      } catch (e) {
        if (/permission|\(#10\)|\(#200\)|OAuth/i.test(String((e as Error).message))) noInsights = true;
      }
    }
    posts.push({ id: m.id, network: "instagram", when: m.timestamp, text: m.caption || "", url: m.permalink || "", image: m.thumbnail_url || m.media_url || "", likes, comments, shares, saves, reach, views, engagement: likes + comments + shares + saves, score: 0, viral: false, top: false });
  }
  let daily: { day: string; reach: number }[] = [];
  if (!noInsights) {
    try {
      const until = Math.floor(Date.now() / 1000);
      const ins = await get(`${id}/insights`, { metric: "reach", period: "day", since: String(until - 29 * 86400), until: String(until), access_token: token });
      daily = (ins.data?.[0]?.values || []).map((v: any) => ({ day: String(v.end_time).slice(0, 10), reach: Number(v.value) || 0 }));
    } catch {}
  } else notes.push("Instagram reach needs the insights permission. Likes and comments are shown. Use Connect again on the Accounts page after the permission is added.");
  return { posts, daily };
}

function rank(posts: PostStat[]) {
  for (const p of posts) p.score = p.reach ?? p.views ?? p.engagement;
  const scores = posts.map((p) => p.score).sort((a, b) => a - b);
  const median = scores.length ? scores[Math.floor(scores.length / 2)] : 0;
  const best = Math.max(0, ...scores);
  for (const p of posts) {
    p.viral = posts.length >= 4 && p.score >= Math.max(5, median * 2.5) && p.score > 0;
    p.top = p.score > 0 && p.score === best;
  }
}

/** Reach and engagement for the recent posts of one connected Facebook Page or Instagram account. */
export async function insightsFor(accountId: number, force = false): Promise<Insights> {
  const hit = cache.get(String(accountId));
  if (!force && hit && Date.now() - hit.at < TTL) return hit.v;
  const notes: string[] = [];
  const t = await tokenOf(accountId);
  if (!t) return { posts: [], notes: ["Account not found."], daily: [] };
  if (t.network === "linkedin") return { posts: [], notes: ["LinkedIn does not share post numbers with this kind of app. Posts made here are listed under Calendar and posts."], daily: [] };
  let v: Insights;
  try {
    if (t.network === "facebook") v = { posts: await facebook(t.externalId, t.token, notes), notes, daily: await fbDaily(t.externalId, t.token) };
    else { const r = await instagram(t.externalId, t.token, notes); v = { posts: r.posts, notes, daily: r.daily }; }
  } catch (e) {
    return { posts: [], notes: [`Could not read the numbers: ${(e as Error).message}`], daily: [] };
  }
  v.posts.sort((a, b) => +new Date(a.when) - +new Date(b.when));
  rank(v.posts);
  cache.set(String(accountId), { at: Date.now(), v });
  return v;
}

/** Which hours of the day (Indian time) and weekdays brought the most reach or engagement. */
export function bestTimes(posts: PostStat[]) {
  const hour = new Map<number, { sum: number; n: number }>();
  const dow = new Map<number, { sum: number; n: number }>();
  for (const p of posts) {
    const d = new Date(new Date(p.when).getTime() + 5.5 * 3600_000);
    const h = d.getUTCHours(), w = d.getUTCDay();
    for (const [m, k] of [[hour, h], [dow, w]] as const) { const c = m.get(k) || { sum: 0, n: 0 }; c.sum += p.score; c.n++; m.set(k, c); }
  }
  const rank = (m: Map<number, { sum: number; n: number }>) => [...m.entries()].map(([k, v]) => ({ key: k, avg: Math.round(v.sum / v.n), n: v.n })).sort((a, b) => b.avg - a.avg);
  return { hours: rank(hour), days: rank(dow) };
}

/** Hashtags in the captions, with the average score of the posts that used them. */
export function hashtagStats(posts: PostStat[]) {
  const m = new Map<string, { sum: number; n: number }>();
  for (const p of posts) for (const t of new Set((p.text.match(/#[\p{L}\p{N}_]+/gu) || []).map((x) => x.toLowerCase()))) { const c = m.get(t) || { sum: 0, n: 0 }; c.sum += p.score; c.n++; m.set(t, c); }
  return [...m.entries()].map(([tag, v]) => ({ tag, avg: Math.round(v.sum / v.n), n: v.n })).sort((a, b) => b.avg - a.avg).slice(0, 8);
}
