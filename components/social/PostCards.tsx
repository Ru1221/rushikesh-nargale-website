import { deletePost, retryPost } from "@/app/admin/social-actions";
import { timeIST } from "@/lib/time";
import type { Account, Post } from "@/lib/social/store";

const STATUS: Record<string, string> = { scheduled: "Scheduled", publishing: "Publishing…", published: "Published", partial: "Partly published", failed: "Failed" };
const NAMES: Record<string, string> = { linkedin: "LinkedIn", facebook: "Facebook", instagram: "Instagram" };

/** A list of posts with their per-account result. Used on the overview and calendar pages. */
export default function PostCards({ list, accs, back }: { list: Post[]; accs: Account[]; back: string }) {
  const names = Object.fromEntries(accs.map((a) => [a.id, a]));
  return (
    <ul className="space-y-3">
      {list.map((p) => (
        <li key={p.id} id={`post-${p.id}`} className="rounded-xl bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="admin-badge">{STATUS[p.status] || p.status}</span>
            <span className="text-xs text-slate-500">{p.scheduled_at ? timeIST(p.scheduled_at) : ""}</span>
          </div>
          <p className="mt-2 whitespace-pre-wrap text-sm">{p.body.slice(0, 400)}{p.body.length > 400 ? "…" : ""}</p>
          {p.media_url && <p className="mt-1 text-xs text-slate-500">{p.media_kind === "video" ? "🎬" : "🖼️"} {p.media_url}</p>}
          <ul className="mt-2 space-y-1 text-xs">
            {(p.results.length ? p.results : p.targets.map((t) => ({ account: t, name: names[t] ? `${NAMES[names[t].provider]}: ${names[t].name}` : `account ${t}`, ok: null as boolean | null, detail: "" }))).map((r) => (
              <li key={r.account} className={r.ok === false ? "text-red-600" : r.ok ? "text-green-700" : "text-slate-500"}>{r.ok === false ? "✗" : r.ok ? "✓" : "•"} {r.name}{r.detail ? ` · ${r.detail}` : ""}</li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            {(p.status === "failed" || p.status === "partial") && <form action={retryPost.bind(null, p.id)}><input type="hidden" name="back" value={back} /><button className="btn btn-outline-dark !py-1 text-sm">Retry failed destinations</button></form>}
            {p.status !== "publishing" && <form action={deletePost.bind(null, p.id)}><input type="hidden" name="back" value={back} /><button className="btn btn-outline-dark !py-1 text-sm" data-confirm="Remove this post from the list? It will not be deleted from the networks.">Remove</button></form>}
          </div>
        </li>
      ))}
    </ul>
  );
}
