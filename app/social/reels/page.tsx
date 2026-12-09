import Link from "next/link";
import { hasDb } from "@/lib/db";
import { accounts } from "@/lib/social/store";
import { insightsFor } from "@/lib/social/insights";

export const metadata = { title: "Instagram library" };
export const dynamic = "force-dynamic";

const num = (n: number | null) => (n === null ? "–" : n.toLocaleString("en-IN"));
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" });

export default async function Reels() {
  if (!hasDb) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Connect the database first.</p>;
  const ig = (await accounts()).find((a) => a.provider === "instagram");
  const data = ig ? await insightsFor(ig.id) : null;
  const posts = [...(data?.posts || [])].reverse();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1>Instagram library</h1><p className="sp-sub !mb-0">Browse Instagram reels and posts with views, reach and engagement.</p></div>
        <Link href="/social/compose" className="btn btn-primary">New post</Link>
      </div>
      {!ig && <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Connect Instagram to see your posts. <Link href="/social/accounts" className="underline">Manage accounts</Link></p>}
      {data?.notes.map((n) => <p key={n} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{n}</p>)}
      <div className="sp-reels">
        {posts.map((p) => (
          <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className="sp-reel" title={p.text.slice(0, 120)}>
            {p.image ? <img src={p.image} alt="" loading="lazy" /> : <div className="grid h-full place-items-center text-4xl">🎬</div>}
            <div className="tag">
              {p.viral && <span className="sp-pill amber">🔥 Viral</span>}
              {p.top && <span className="sp-pill violet">⭐ Best</span>}
            </div>
            <div className="meta">
              <p className="mb-1 line-clamp-2">{p.text || "(no caption)"}</p>
              <p>{day(p.when)} · 👁 {num(p.views ?? p.reach)} · ❤ {p.likes} · 💬 {p.comments}</p>
            </div>
          </a>
        ))}
      </div>
      {ig && posts.length === 0 && <p className="text-sm text-slate-500">No posts found yet.</p>}
    </div>
  );
}
