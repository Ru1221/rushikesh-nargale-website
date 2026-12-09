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
        "update social_posts set status='publishing' where id = (select id from social_posts where status='scheduled' and scheduled_at <= now() order by scheduled_at limit 1) returning id, body, media_url, media_kind, link_url, targets",
      ))[0];
      if (!due) break;
      const results: Post["results"] = [];
      for (const id of due.targets) {
        const t = await tokenOf(id);
        const name = (await q<{ name: string; provider: string }>("select name, provider from social_accounts where id=$1", [id]))[0];
        const label = name ? `${name.provider}: ${name.name}` : `account ${id}`;
        if (!t) { results.push({ account: id, name: label, ok: false, detail: "account was disconnected" }); continue; }
        try {
          const ref = await publish(t, { body: due.body, mediaUrl: due.media_url, mediaKind: due.media_kind, linkUrl: due.link_url });
          results.push({ account: id, name: label, ok: true, detail: ref });
        } catch (e) {
          results.push({ account: id, name: label, ok: false, detail: String((e as Error).message || e).slice(0, 300) });
        }
      }
      const ok = results.filter((r) => r.ok).length;
      await q("update social_posts set status=$1, results=$2 where id=$3", [ok === results.length ? "published" : ok ? "partial" : "failed", JSON.stringify(results), due.id]);
    }
  } finally {
    busy = false;
  }
}

export { posts };
