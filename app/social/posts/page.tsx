import { hasDb } from "@/lib/db";
import { accounts, posts } from "@/lib/social/store";
import PostCards from "@/components/social/PostCards";

export const metadata = { title: "Calendar and posts" };
export const dynamic = "force-dynamic";

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "No date");

export default async function PostsPage() {
  if (!hasDb) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Connect the database to use the Social panel.</p>;
  const [accs, list] = await Promise.all([accounts(), posts()]);
  const groups = new Map<string, typeof list>();
  for (const p of [...list].sort((a, b) => +new Date(b.scheduled_at || b.created_at) - +new Date(a.scheduled_at || a.created_at))) {
    const k = day(p.scheduled_at || p.created_at);
    groups.set(k, [...(groups.get(k) || []), p]);
  }
  return (
    <div className="max-w-4xl space-y-8">
      <h1 className="text-2xl font-bold text-navy-900">Calendar and posts</h1>
      {list.length === 0 && <p className="text-sm text-slate-500">No posts yet.</p>}
      {[...groups.entries()].map(([d, items]) => (
        <section key={d}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{d}</h2>
          <PostCards list={items} accs={accs} back="/social/posts" />
        </section>
      ))}
    </div>
  );
}
