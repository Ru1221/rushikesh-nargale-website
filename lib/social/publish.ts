import { hasDb, q } from "../db";
import { publish } from "./providers";
import { posts, tokenOf, type Post } from "./store";

let busy = false;

/** Publishes every post whose time has come. Called every minute by the scheduler and right after "Publish now". */
export async function publishDue() {
  if (!hasDb || busy) return;
  busy = true;
  try {
    for (;;) {
      const due = (await q<Post>(
        `update social_posts set status='publishing'
         where id = (select id from social_posts where status='scheduled' and scheduled_at <= now()
                     order by scheduled_at, id limit 1 for update skip locked)
         returning id, body, media_url, media_kind, link_url, targets, results`,
      ))[0];
      if (!due) break;
      const targets = [...new Set(due.targets)];
      const results: Post["results"] = due.results.filter((result) => result.ok && targets.includes(result.account));
      for (const id of targets) {
        if (results.some((result) => result.account === id)) continue;
        const name = (await q<{ name: string; provider: string }>("select name, provider from social_accounts where id=$1", [id]))[0];
        const label = name ? `${name.provider}: ${name.name}` : `account ${id}`;
        try {
          const t = await tokenOf(id);
          if (!t) throw new Error("Account was disconnected");
          const ref = await publish(t, { body: due.body, mediaUrl: due.media_url, mediaKind: due.media_kind, linkUrl: due.link_url });
          results.push({ account: id, name: label, ok: true, detail: ref });
        } catch (e) {
          results.push({ account: id, name: label, ok: false, detail: String((e as Error).message || e).slice(0, 300) });
        }
        await q("update social_posts set results=$2 where id=$1", [due.id, JSON.stringify(results)]);
      }
      const ok = results.filter((r) => r.ok).length;
      await q("update social_posts set status=$1, results=$2 where id=$3", [ok && ok === targets.length ? "published" : ok ? "partial" : "failed", JSON.stringify(results), due.id]);
    }
  } finally {
    busy = false;
  }
}

export { posts };
