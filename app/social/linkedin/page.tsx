import { hasDb, q } from "@/lib/db";
import { AreaChart, BarChart, DonutChart } from "@/components/social/Charts";
import LineChart from "@/components/social/LineChart";
import { addLinkedInStat, removeLinkedInStat } from "../linkedin-actions";

export const metadata = { title: "LinkedIn" };
export const dynamic = "force-dynamic";

interface Row { id: number; day: string; label: string; url: string; reach: number; likes: number; comments: number; shares: number }
const short = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric", month: "short" });

export default async function LinkedIn(props: { searchParams: Promise<Record<string, string>> }) {
  const sp = await props.searchParams;
  if (!hasDb) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Connect the database first.</p>;
  const rows = (await q<Row>("select id, to_char(day,'YYYY-MM-DD') as day, label, url, reach, likes, comments, shares from social_manual where network='linkedin' order by day, id").catch(() => [])) as Row[];
  const sent = await q<{ body: string; at: string }>("select body, to_char(coalesce(scheduled_at, created_at) at time zone 'Asia/Kolkata','YYYY-MM-DD') as at from social_posts where status in ('published','partial') order by 2 desc limit 10").catch(() => []);
  const eng = (r: Row) => r.likes + r.comments + r.shares;
  const score = (r: Row) => r.reach || eng(r);
  const sorted = [...rows].sort((a, b) => score(b) - score(a));
  const sum = (f: (r: Row) => number) => rows.reduce((a, r) => a + f(r), 0);
  const med = rows.length ? [...rows].map(score).sort((a, b) => a - b)[Math.floor(rows.length / 2)] : 0;
  return (
    <div className="space-y-6">
      <div><h1>LinkedIn performance</h1><p className="sp-sub !mb-0">LinkedIn does not hand post numbers to apps like this one, so you copy them from LinkedIn once (Analytics on your post, 30 seconds). The graphs and the best-post ranking are then automatic.</p></div>
      {sp.done && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{sp.done}</p>}
      {sp.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{sp.error}</p>}

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[["Posts tracked", rows.length], ["Impressions", sum((r) => r.reach)], ["Reactions", sum((r) => r.likes)], ["Comments and reposts", sum((r) => r.comments + r.shares)]].map(([l, v]) => <div key={String(l)} className="sp-card sp-stat"><b>{Number(v).toLocaleString("en-IN")}</b><span>{l}</span></div>)}
      </section>

      <section className="sp-card">
        <h2 className="mb-3 font-semibold">➕ Add a post's numbers</h2>
        <form action={addLinkedInStat} className="grid gap-3 sm:grid-cols-4">
          <div><label className="label" htmlFor="day">Posted on</label><input id="day" name="day" type="date" className="input" required /></div>
          <div className="sm:col-span-3"><label className="label" htmlFor="label">Post (first words)</label><input id="label" name="label" className="input" list="sent" required />
            <datalist id="sent">{sent.map((s, i) => <option key={i} value={s.body.replace(/\s+/g, " ").slice(0, 60)} />)}</datalist></div>
          <div><label className="label" htmlFor="reach">Impressions</label><input id="reach" name="reach" type="number" min="0" className="input" /></div>
          <div><label className="label" htmlFor="likes">Reactions</label><input id="likes" name="likes" type="number" min="0" className="input" /></div>
          <div><label className="label" htmlFor="comments">Comments</label><input id="comments" name="comments" type="number" min="0" className="input" /></div>
          <div><label className="label" htmlFor="shares">Reposts</label><input id="shares" name="shares" type="number" min="0" className="input" /></div>
          <div className="sm:col-span-3"><label className="label" htmlFor="url">Link to the post (optional)</label><input id="url" name="url" className="input" placeholder="https://www.linkedin.com/posts/…" /></div>
          <div className="flex items-end"><button className="btn btn-primary w-full">Save</button></div>
        </form>
      </section>

      {rows.length > 0 && (
        <>
          <section className="sp-card"><h2 className="mb-3 font-semibold">Impressions and engagement over time</h2>
            <LineChart series={[{ name: "Impressions", color: "#0b5cff", points: rows.map((r) => ({ label: short(r.day), value: r.reach })) }, { name: "Engagement", color: "#f97316", points: rows.map((r) => ({ label: short(r.day), value: eng(r) })) }]} /></section>
          <section className="grid gap-5 lg:grid-cols-2">
            <div className="sp-card"><h2 className="mb-3 font-semibold">Engagement per post</h2><BarChart data={rows.slice(-8).map((r) => ({ label: short(r.day), value: eng(r) }))} /></div>
            <div className="sp-card"><h2 className="mb-3 font-semibold">What people did</h2><DonutChart center="actions" data={[{ label: "Reactions", value: sum((r) => r.likes) }, { label: "Comments", value: sum((r) => r.comments) }, { label: "Reposts", value: sum((r) => r.shares) }].filter((d) => d.value > 0)} /></div>
          </section>
          <section className="sp-card"><h2 className="mb-3 font-semibold">Impressions growth</h2><AreaChart color="#0b5cff" points={rows.map((r) => ({ label: short(r.day), value: r.reach }))} /></section>
          <section className="sp-card">
            <h2 className="mb-3 font-semibold">Best posts</h2>
            <ul className="space-y-3">
              {sorted.slice(0, 5).map((r, i) => (
                <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3 text-sm last:border-0">
                  <div className="min-w-0 flex-1"><div className="mb-1 flex items-center gap-2 text-xs text-slate-500">{short(r.day)}{i === 0 && <span className="sp-pill violet">⭐ Best</span>}{rows.length >= 4 && score(r) >= Math.max(5, med * 2.5) && <span className="sp-pill amber">🔥 Viral</span>}</div>
                    <p>{r.label}</p><p className="text-xs text-slate-500">👁 {r.reach.toLocaleString("en-IN")} · 👍 {r.likes} · 💬 {r.comments} · ↻ {r.shares}{r.url && <> · <a className="text-cyan-700 underline" href={r.url} target="_blank" rel="noreferrer">Open</a></>}</p></div>
                  <form action={removeLinkedInStat.bind(null, r.id)}><button className="text-xs text-red-600">Remove</button></form>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      {rows.length === 0 && <p className="text-sm text-slate-500">No LinkedIn numbers yet. Add your first post above and the graphs appear.</p>}
    </div>
  );
}
