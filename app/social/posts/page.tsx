import Link from "next/link";
import { hasDb } from "@/lib/db";
import { accounts, posts } from "@/lib/social/store";
import PostCards from "@/components/social/PostCards";

export const metadata = { title: "Post history" };
export const dynamic = "force-dynamic";

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "No date");

const FILTERS = [
  { key: "", label: "All posts", statuses: null },
  { key: "published", label: "Published", statuses: ["published"] },
  { key: "scheduled", label: "Scheduled", statuses: ["scheduled"] },
  { key: "draft", label: "Drafts", statuses: ["draft"] },
  { key: "issues", label: "Needs review", statuses: ["failed", "partial"] },
];

export default async function PostsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  if (!hasDb) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Connect the database to use the Social panel.</p>;
  const { status } = await searchParams;
  const filter = FILTERS.find(({ key }) => key === status) ?? FILTERS[0];
  const [accs, list] = await Promise.all([accounts(), posts(filter.statuses)]);
  const groups = new Map<string, typeof list>();
  for (const p of [...list].sort((a, b) => +new Date(b.scheduled_at || b.created_at) - +new Date(a.scheduled_at || a.created_at))) {
    const k = day(p.scheduled_at || p.created_at);
    groups.set(k, [...(groups.get(k) || []), p]);
  }
  return (
    <div className="max-w-4xl space-y-8">
      <header className="sp-page-heading">
        <div><h1>Post history</h1><p className="sp-sub !mb-0">Review recent posts and delivery results for each destination.</p></div>
        <Link href="/social/compose" className="btn btn-primary">New post</Link>
      </header>
      <nav className="flex flex-wrap gap-2" aria-label="Filter posts by status">
        {FILTERS.map(({ key, label }) => (
          <Link key={key} href={key ? `/social/posts?status=${key}` : "/social/posts"} aria-current={key === filter.key ? "page" : undefined}
            className={`btn !py-2 text-sm ${key === filter.key ? "btn-primary" : "btn-outline-dark"}`}>{label}</Link>
        ))}
      </nav>
      {list.length === 0 && <p className="sp-card text-sm text-slate-500">No posts for this filter.</p>}
      {[...groups.entries()].map(([d, items]) => (
        <section key={d}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">{d}</h2>
          <PostCards list={items} accs={accs} back="/social/posts" />
        </section>
      ))}
    </div>
  );
}
