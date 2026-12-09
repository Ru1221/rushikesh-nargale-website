import Link from "next/link";
import { hasDb } from "@/lib/db";
import { accounts, posts } from "@/lib/social/store";
import { dryRun } from "@/lib/social/providers";
import { STAGES, SOURCES, allLeads, syncInquiries } from "@/lib/social/crm";
import Icon from "@/components/social/Icon";
import LivePulse from "@/components/social/LivePulse";
import { BarChart, DonutChart } from "@/components/social/Charts";
import { insightsFor } from "@/lib/social/insights";
import LineChart from "@/components/social/LineChart";
import { q } from "@/lib/db";
import PostCards from "@/components/social/PostCards";
import { timeIST } from "@/lib/time";

export const metadata = { title: "Overview" };
export const dynamic = "force-dynamic";

const NAMES: Record<string, string> = { linkedin: "LinkedIn", facebook: "Facebook", instagram: "Instagram" };

export default async function SocialOverview(props: { searchParams: Promise<Record<string, string>> }) {
  const sp = await props.searchParams;
  if (!hasDb) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Connect the database to use the Growth panel.</p>;
  await syncInquiries();
  const [accs, list, leads] = await Promise.all([accounts(), posts(), allLeads()]);
  const perf = await Promise.all(accs.filter((a) => a.provider !== "linkedin").map(async (a) => ({ a, d: await insightsFor(a.id).catch(() => null) })));
  const li = await q<{ day: string; label: string; reach: number; likes: number; comments: number; shares: number }>("select to_char(day,'YYYY-MM-DD') as day, label, reach, likes, comments, shares from social_manual where network='linkedin' order by day").catch(() => []);
  const all = perf.flatMap((p) => (p.d?.posts || []).map((x) => ({ ...x, net: p.a.provider })));
  const reachSum = all.reduce((t, x) => t + (x.reach || 0), 0) + li.reduce((t, x) => t + x.reach, 0);
  const engSum = all.reduce((t, x) => t + x.engagement, 0) + li.reduce((t, x) => t + x.likes + x.comments + x.shares, 0);
  const topPost = [...all].sort((a, b) => b.score - a.score)[0];
  const tl = [...all].sort((a, b) => +new Date(a.when) - +new Date(b.when));
  const shortD = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" });
  const count = (s: string) => list.filter((p) => p.status === s).length;
  const next = list.filter((p) => p.status === "scheduled" && p.scheduled_at).sort((a, b) => +new Date(a.scheduled_at!) - +new Date(b.scheduled_at!))[0];
  const due = leads.filter((l) => l.follow_up_at && new Date(l.follow_up_at) <= new Date(Date.now() + 86_400_000)).sort((a, b) => +new Date(a.follow_up_at!) - +new Date(b.follow_up_at!));
  const bySource = Object.entries(SOURCES).map(([k, v]) => [v, leads.filter((l) => l.source === k).length] as const).filter(([, n]) => n > 0);
  const maxSrc = Math.max(1, ...bySource.map(([, n]) => n));
  const maxStage = Math.max(1, ...STAGES.map((s) => leads.filter((l) => l.stage === s).length));
  const won = leads.filter((l) => l.stage === "Won").length;
  const rate = leads.length ? Math.round((won / leads.length) * 100) : 0;
  return (
    <div className="space-y-6">
      {dryRun() && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Test mode is on: nothing is sent to the real networks.</p>}
      {sp.sent && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Sent to the publisher. The result appears below in a minute.</p>}
      {sp.scheduled && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Scheduled.</p>}
      {sp.connected && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Connected.</p>}
      {sp.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{sp.error.replace(/-/g, " ")}</p>}

      <section className="sp-hero flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>Your AI sales pipeline</h1>
          <p className="mt-1 max-w-xl">Post to LinkedIn, Facebook and Instagram, capture the leads that come back, follow them up, and watch what works. All in one place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/social/compose" className="btn" style={{ background: "#fff", color: "#0b5cff" }}>✍️ New post</Link>
          <Link href="/social/leads" className="btn btn-outline-dark">👥 Open CRM</Link>
        </div>
      </section>

      <LivePulse />

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Performance</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {([["Total reach", reachSum.toLocaleString("en-IN"), "eye", ""], ["Total engagement", engSum.toLocaleString("en-IN"), "check", "green"], ["Posts tracked", String(all.length + li.length), "film", "violet"], ["Avg engagement per post", String(all.length + li.length ? Math.round(engSum / (all.length + li.length)) : 0), "chart", "amber"]] as const).map(([label, v, ic, tone]) => (
            <div key={label} className="sp-card sp-stat"><span className={`sp-ico ${tone}`}><Icon name={ic} /></span><b>{v}</b><span>{label}</span></div>
          ))}
        </div>
        <div className="grid gap-5 lg:grid-cols-3">
          <div className="sp-card lg:col-span-2">
            <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">Reach and engagement per post</h3><Link href="/social/analytics" className="text-sm text-cyan-700">Full analytics →</Link></div>
            <LineChart series={[{ name: "Reach", color: "#0b5cff", points: tl.map((x) => ({ label: shortD(x.when), value: x.reach || 0 })) }, { name: "Engagement", color: "#f97316", points: tl.map((x) => ({ label: shortD(x.when), value: x.engagement })) }]} height={220} />
          </div>
          <div className="sp-card">
            <h3 className="mb-3 font-semibold">⭐ Best post</h3>
            {topPost ? (
              <div className="space-y-2 text-sm">
                {topPost.image && <img src={topPost.image} alt="" className="h-36 w-full rounded-lg object-cover" />}
                <span className="sp-pill violet">{topPost.net === "instagram" ? "Instagram" : "Facebook"} · {shortD(topPost.when)}</span>
                <p className="line-clamp-3">{topPost.text || "(no caption)"}</p>
                <p className="text-slate-600">👁 {(topPost.reach ?? topPost.views ?? 0).toLocaleString("en-IN")} · ❤ {topPost.likes} · 💬 {topPost.comments}{topPost.shares ? ` · ↗ ${topPost.shares}` : ""}</p>
                {topPost.url && <a className="text-cyan-700 underline" href={topPost.url} target="_blank" rel="noreferrer">Open post</a>}
              </div>
            ) : <p className="text-sm text-slate-500">Your best post shows here after your first post.</p>}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {perf.map(({ a, d }) => {
            const ps = d?.posts || [];
            return <div key={a.id} className="sp-card text-sm"><b>{a.provider === "instagram" ? "Instagram" : "Facebook"}: {a.name}</b><p className="mt-1 text-slate-600">{ps.length} posts · reach {ps.reduce((t, x) => t + (x.reach || 0), 0).toLocaleString("en-IN")} · ❤ {ps.reduce((t, x) => t + x.likes, 0)} · 💬 {ps.reduce((t, x) => t + x.comments, 0)}</p></div>;
          })}
          <div className="sp-card text-sm"><b>LinkedIn: Rushikesh Nargale</b><p className="mt-1 text-slate-600">{li.length ? `${li.length} posts · impressions ${li.reduce((t, x) => t + x.reach, 0).toLocaleString("en-IN")} · 👍 ${li.reduce((t, x) => t + x.likes, 0)}` : "No numbers yet."} <Link href="/social/linkedin" className="text-cyan-700 underline">Add numbers</Link></p></div>
        </div>
      </section>

      <section className="sp-card">
        <h2 className="mb-1 font-semibold">Start here: 4 simple steps</h2>
        <p className="mb-4 text-sm text-slate-500">Follow these in order. A green tick means it is done.</p>
        <ol className="sp-steps">
          {([
            [accs.length > 0, "1", "Connect your accounts", "Link LinkedIn, Facebook and Instagram once.", "/social/accounts", "Open Accounts"],
            [list.length > 0, "2", "Make your first post", "Write it (or let AI draft it) and publish to all three.", "/social/compose", "New post"],
            [leads.length > 0, "3", "Collect leads", "Website enquiries and Instagram comments arrive here as leads.", "/social/leads", "Open CRM"],
            [leads.some((l) => l.stage !== "New"), "4", "Follow up and win", "Move each lead along the pipeline and send the AI follow-up.", "/social/leads", "Open pipeline"],
          ] as const).map(([done, n, title, text, href, cta]) => (
            <li key={n} className={done ? "done" : ""}>
              <span className="n">{done ? "✓" : n}</span>
              <div><b>{title}</b><p>{text}</p></div>
              <Link href={href} className="btn btn-outline-dark !py-1.5 text-sm">{cta}</Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {([["Leads", String(leads.length), "users", ""], ["Won", `${won} (${rate}%)`, "check", "green"], ["Follow-ups due", String(due.length), "bell", "amber"], ["Scheduled posts", String(count("scheduled")), "calendar", "violet"], ["Published", String(count("published") + count("partial")), "edit", ""]] as const).map(([label, v, ic, tone]) => (
          <div key={label} className="sp-card sp-stat"><span className={`sp-ico ${tone}`}><Icon name={ic} /></span><b>{v}</b><span>{label}</span></div>
        ))}
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        <div className="sp-card lg:col-span-2">
          <h2 className="mb-3 font-semibold">Pipeline</h2>
          <ul className="space-y-3">
            {STAGES.map((s) => {
              const n = leads.filter((l) => l.stage === s).length;
              return <li key={s} className="flex items-center gap-3 text-sm"><span className="w-24 text-slate-500">{s}</span><div className="sp-bar flex-1"><i style={{ width: `${(n / maxStage) * 100}%` }} /></div><b className="w-6 text-right">{n}</b></li>;
            })}
          </ul>
          {bySource.length > 0 && (
            <>
              <h2 className="mb-3 mt-6 font-semibold">Where leads come from</h2>
              <ul className="space-y-3">
                {bySource.map(([name, n]) => <li key={name} className="flex items-center gap-3 text-sm"><span className="w-24 text-slate-500">{name}</span><div className="sp-bar flex-1"><i style={{ width: `${(n / maxSrc) * 100}%` }} /></div><b className="w-6 text-right">{n}</b></li>)}
              </ul>
            </>
          )}
        </div>
        <div className="space-y-5">
          <div className="sp-card">
            <h2 className="mb-3 font-semibold">⏰ Follow up today</h2>
            {due.length === 0 && <p className="text-sm text-slate-500">Nothing due. Add a follow-up date on a lead to see it here.</p>}
            <ul className="space-y-2 text-sm">
              {due.slice(0, 6).map((l) => <li key={l.id}><Link href={`/social/leads/${l.id}`} className="font-semibold text-cyan-700">{l.name}</Link><span className="text-slate-500"> · {timeIST(l.follow_up_at!)}</span></li>)}
            </ul>
          </div>
          <div className="sp-card">
            <h2 className="mb-2 font-semibold">Connected accounts</h2>
            {accs.length === 0 && <p className="text-sm text-slate-500">Nothing connected yet.</p>}
            <ul className="space-y-1 text-sm">{accs.map((a) => <li key={a.id}>✅ {NAMES[a.provider]}: {a.name}</li>)}</ul>
            {next && <p className="mt-3 text-sm text-slate-600">Next post: <strong>{timeIST(next.scheduled_at!)}</strong></p>}
          </div>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        <div className="sp-card"><h2 className="mb-3 font-semibold">Leads by stage</h2><BarChart data={STAGES.map((st) => ({ label: st, value: leads.filter((l) => l.stage === st).length }))} /></div>
        <div className="sp-card"><h2 className="mb-3 font-semibold">Where leads come from</h2>{bySource.length ? <DonutChart center="leads" data={bySource.map(([name, n]) => ({ label: name, value: n }))} /> : <p className="text-sm text-slate-500">No leads yet. They appear here by source.</p>}</div>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">Latest posts from here</h2><Link href="/social/posts" className="text-sm text-cyan-700">Calendar and all posts →</Link></div>
        {list.length === 0 ? <p className="text-sm text-slate-500">No posts made from this panel yet.</p> : <PostCards list={list.slice(0, 4)} accs={accs} back="/social" />}
      </section>
    </div>
  );
}
