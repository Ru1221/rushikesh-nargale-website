import { q } from "../db";
import { accounts, tokenOf } from "./store";
import { allLeads } from "./crm";

const GRAPH = "https://graph.facebook.com/v21.0";

export interface LiveAccount { id: number; name: string; network: "facebook" | "instagram"; followers: number; media: number }
export interface Live { at: string; accounts: LiveAccount[]; leads: { total: number; open: number; won: number; byStage: Record<string, number> } }

let memo: { at: number; v: Live } | null = null;

/** Current follower numbers from Facebook and Instagram plus lead counts. Saved once a day so growth can be drawn. */
export async function liveNumbers(): Promise<Live> {
  if (memo && Date.now() - memo.at < 15_000) return memo.v;
  const list: LiveAccount[] = [];
  for (const a of await accounts()) {
    if (a.provider === "linkedin") continue;
    const t = await tokenOf(a.id);
    if (!t) continue;
    try {
      const fields = a.provider === "instagram" ? "followers_count,media_count" : "followers_count,fan_count";
      const j = await (await fetch(`${GRAPH}/${t.externalId}?${new URLSearchParams({ fields, access_token: t.token })}`, { signal: AbortSignal.timeout(12_000) })).json();
      if (j.error) continue;
      const followers = Number(j.followers_count ?? j.fan_count ?? 0);
      const media = Number(j.media_count ?? 0);
      list.push({ id: a.id, name: a.name, network: a.provider as "facebook" | "instagram", followers, media });
      await q(
        "insert into social_snapshots (account_id, day, followers, media) values ($1, (now() at time zone 'Asia/Kolkata')::date, $2, $3) on conflict (account_id, day) do update set followers=excluded.followers, media=excluded.media",
        [a.id, followers, media],
      ).catch(() => {});
    } catch {}
  }
  const leads = await allLeads().catch(() => []);
  const byStage: Record<string, number> = {};
  for (const l of leads) byStage[l.stage] = (byStage[l.stage] || 0) + 1;
  const v: Live = {
    at: new Date().toISOString(), accounts: list,
    leads: { total: leads.length, open: leads.filter((l) => !["Won", "Lost"].includes(l.stage)).length, won: byStage.Won || 0, byStage },
  };
  memo = { at: Date.now(), v };
  return v;
}

export const followerHistory = (accountId: number) =>
  q<{ day: string; followers: number }>("select to_char(day, 'YYYY-MM-DD') as day, followers from social_snapshots where account_id=$1 order by day desc limit 30", [accountId]).then((r) => r.reverse());
