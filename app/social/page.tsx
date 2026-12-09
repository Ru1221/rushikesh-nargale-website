import Link from "next/link";
import { hasDb } from "@/lib/db";
import { accounts, posts } from "@/lib/social/store";
import { dryRun } from "@/lib/social/providers";
import PostCards from "@/components/social/PostCards";
import { timeIST } from "@/lib/time";

export const metadata = { title: "Overview" };
export const dynamic = "force-dynamic";

const NAMES: Record<string, string> = { linkedin: "LinkedIn", facebook: "Facebook", instagram: "Instagram" };

export default async function SocialOverview(props: { searchParams: Promise<Record<string, string>> }) {
  const sp = await props.searchParams;
  if (!hasDb) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Connect the database to use the Social panel.</p>;
  const [accs, list] = await Promise.all([accounts(), posts()]);
  const count = (s: string) => list.filter((p) => p.status === s).length;
  const next = list.filter((p) => p.status === "scheduled" && p.scheduled_at).sort((a, b) => +new Date(a.scheduled_at!) - +new Date(b.scheduled_at!))[0];
  const stats: [string, number][] = [["Connected accounts", accs.length], ["Scheduled", count("scheduled")], ["Published", count("published") + count("partial")], ["Needs attention", count("failed")]];
  return (
    <div className="max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Social media</h1>
        <p className="mt-1 text-sm text-slate-600">One place for LinkedIn, Facebook and Instagram. Nothing is posted without you pressing the button.</p>
      </div>
      {dryRun() && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Test mode is on: nothing is sent to the real networks.</p>}
      {sp.connected && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Connected.</p>}
      {sp.sent && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Sent to the publisher. The result appears below in a minute.</p>}
      {sp.scheduled && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Scheduled.</p>}
      {sp.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{sp.error.replace(/-/g, " ")}</p>}

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(([label, n]) => (
          <div key={label} className="rounded-xl bg-white p-5 shadow-sm">
            <p className="text-3xl font-bold text-navy-900">{n}</p>
            <p className="text-sm text-slate-500">{label}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Quick start</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/social/compose" className="btn btn-primary !py-2">New post</Link>
            <Link href="/social/ideas" className="btn btn-outline-dark !py-2">Get a week of ideas</Link>
          </div>
          {next && <p className="mt-4 text-sm text-slate-600">Next scheduled post: <strong>{timeIST(next.scheduled_at!)}</strong></p>}
        </div>
        <div className="rounded-xl bg-white p-5 shadow-sm">
          <h2 className="font-semibold">Accounts</h2>
          {accs.length === 0 && <p className="mt-2 text-sm text-slate-500">Nothing connected yet.</p>}
          <ul className="mt-2 list-disc pl-5 text-sm">{accs.map((a) => <li key={a.id}>{NAMES[a.provider]}: {a.name}</li>)}</ul>
          <Link href="/social/accounts" className="mt-3 inline-block text-sm text-cyan-700 underline">Manage accounts</Link>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">Latest posts</h2><Link href="/social/posts" className="text-sm text-cyan-700 underline">Calendar and all posts</Link></div>
        {list.length === 0 ? <p className="text-sm text-slate-500">No posts yet.</p> : <PostCards list={list.slice(0, 5)} accs={accs} back="/social" />}
      </section>
    </div>
  );
}
