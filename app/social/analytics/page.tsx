import Link from "next/link";
import { hasDb } from "@/lib/db";
import { accounts } from "@/lib/social/store";
import { insightsFor, bestTimes, hashtagStats, type PostStat } from "@/lib/social/insights";
import { AreaChart, BarChart, DonutChart } from "@/components/social/Charts";
import { followerHistory } from "@/lib/social/live";
import LivePulse from "@/components/social/LivePulse";
import LineChart from "@/components/social/LineChart";

export const metadata = { title: "Analytics" };
export const dynamic = "force-dynamic";

const NAMES: Record<string, string> = { linkedin: "LinkedIn", facebook: "Facebook", instagram: "Instagram" };
const short = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" });
const num = (n: number | null) => (n === null ? "–" : n.toLocaleString("en-IN"));

export default async function Analytics(props: { searchParams: Promise<Record<string, string>> }) {
  const sp = await props.searchParams;
  if (!hasDb) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Connect the database to use the Social panel.</p>;
  const accs = (await accounts()).filter((a) => a.provider !== "linkedin");
  const current = accs.find((a) => String(a.id) === sp.acc) || accs[0];
  const data = current ? await insightsFor(current.id, sp.refresh === "1") : null;
  const posts: PostStat[] = data?.posts || [];
  const growth = current ? await followerHistory(current.id).catch(() => []) : [];
  const hasReach = posts.some((p) => p.reach !== null);
  const total = (f: (p: PostStat) => number) => posts.reduce((a, p) => a + f(p), 0);
  const best = [...posts].sort((a, b) => b.score - a.score).slice(0, 5);
  const cards: [string, string][] = [
    ["Posts checked", String(posts.length)],
    [hasReach ? "Total reach" : "Total engagement", num(hasReach ? total((p) => p.reach || 0) : total((p) => p.engagement))],
    ["Likes", num(total((p) => p.likes))],
    ["Comments and shares", num(total((p) => p.comments + p.shares))],
  ];
  return (
    <div className="max-w-5xl space-y-8">
      <header className="sp-page-heading">
        <div><h1>Analytics</h1><p className="sp-sub !mb-0">Compare reach, engagement and audience growth on Facebook and Instagram.</p></div>
        <Link href="/social/linkedin" className="btn btn-outline-dark">LinkedIn metrics</Link>
      </header>

      {accs.length === 0 && <p className="sp-card">Connect Facebook or Instagram to see performance. <Link href="/social/accounts" className="text-cyan-700 underline">Manage accounts</Link></p>}
      {current && posts.length === 0 && <p className="sp-card text-sm text-slate-500">No posts with metrics for this account yet.</p>}

      {accs.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {accs.map((a) => (
            <Link key={a.id} href={`/social/analytics?acc=${a.id}`} className={`btn !py-2 text-sm ${current?.id === a.id ? "btn-primary" : "btn-outline-dark"}`}>{NAMES[a.provider]}: {a.name}</Link>
          ))}
          {current && <Link href={`/social/analytics?acc=${current.id}&refresh=1`} className="text-sm text-cyan-700 underline">Refresh numbers</Link>}
        </div>
      )}

      {data?.notes.map((n) => <p key={n} className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{n}</p>)}

      {current && posts.length > 0 && (
        <>
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {cards.map(([label, v]) => (
              <div key={label} className="rounded-xl bg-white p-5 shadow-sm"><p className="text-3xl font-bold text-navy-900">{v}</p><p className="text-sm text-slate-500">{label}</p></div>
            ))}
          </section>

          <section className="rounded-xl bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-semibold">Performance of each post over time</h2>
            <LineChart
              series={[
                ...(hasReach ? [{ name: "Reach", color: "#0ea5e9", points: posts.map((p) => ({ label: short(p.when), value: p.reach || 0 })) }] : []),
                { name: "Engagement (likes, comments, shares)", color: "#f97316", points: posts.map((p) => ({ label: short(p.when), value: p.engagement })) },
              ]}
            />
          </section>

          <section className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl bg-white p-5 shadow-sm"><h2 className="mb-3 font-semibold">Engagement per post</h2><BarChart data={posts.slice(-8).map((p) => ({ label: short(p.when), value: p.engagement }))} /></div>
            <div className="rounded-xl bg-white p-5 shadow-sm"><h2 className="mb-3 font-semibold">What people did</h2><DonutChart center="actions" data={[{ label: "Likes", value: total((p) => p.likes) }, { label: "Comments", value: total((p) => p.comments) }, { label: "Shares", value: total((p) => p.shares) }, { label: "Saves", value: total((p) => p.saves) }].filter((d) => d.value > 0)} /></div>
          </section>
          <section className="rounded-xl bg-white p-5 shadow-sm">
            <h2 className="mb-3 font-semibold">Followers over time</h2>
            <AreaChart color="#12b76a" points={growth.map((g) => ({ label: short(g.day), value: g.followers }))} />
          </section>

          <section className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl bg-white p-5 shadow-sm">
              <h2 className="mb-3 font-semibold">Best time to post</h2>
              <BarChart color={undefined} data={bestTimes(posts).hours.slice(0, 6).map((h) => ({ label: `${h.key % 12 || 12}${h.key < 12 ? "am" : "pm"}`, value: h.avg }))} />
              <p className="mt-2 text-xs text-slate-500">Average {hasReach ? "reach" : "engagement"} by the hour you posted (Indian time).</p>
            </div>
            <div className="rounded-xl bg-white p-5 shadow-sm">
              <h2 className="mb-3 font-semibold">Hashtags that worked</h2>
              {hashtagStats(posts).length === 0 ? <p className="text-sm text-slate-500">No hashtags found in your captions yet.</p> : <ul className="space-y-2 text-sm">{hashtagStats(posts).map((t) => <li key={t.tag} className="flex justify-between gap-3"><span className="sp-pill">{t.tag}</span><span className="text-slate-600">avg {t.avg} · used {t.n}×</span></li>)}</ul>}
            </div>
          </section>

          {data && data.daily.length > 1 && (
            <section className="rounded-xl bg-white p-5 shadow-sm">
              <h2 className="mb-3 font-semibold">Account reach, last 30 days</h2>
              <LineChart series={[{ name: "Daily reach", color: "#8b5cf6", points: data.daily.map((d) => ({ label: short(d.day), value: d.reach })) }]} />
            </section>
          )}

          <section>
            <h2 className="mb-3 text-lg font-semibold">Best posts</h2>
            <ul className="space-y-3">
              {best.map((p) => (
                <li key={p.id} className="flex gap-4 rounded-xl bg-white p-4 shadow-sm">
                  {p.image && <img src={p.image} alt="" className="h-20 w-20 shrink-0 rounded-lg object-cover" />}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span>{short(p.when)}</span>
                      {p.viral && <span className="admin-badge">🔥 Viral</span>}
                      {p.top && <span className="admin-badge">⭐ Best</span>}
                    </div>
                    <p className="mt-1 line-clamp-2 text-sm">{p.text || "(no text)"}</p>
                    <p className="mt-1 text-xs text-slate-600">
                      {p.reach !== null && <>Reach <strong>{num(p.reach)}</strong> · </>}
                      {p.views !== null && <>Views <strong>{num(p.views)}</strong> · </>}
                      ❤ {p.likes} · 💬 {p.comments}{p.shares ? ` · ↗ ${p.shares}` : ""}{p.saves ? ` · 🔖 ${p.saves}` : ""}
                      {p.url && <> · <a className="text-cyan-700 underline" href={p.url} target="_blank" rel="noreferrer">Open</a></>}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="sp-table-scroll rounded-xl bg-white p-4 shadow-sm">
            <h2 className="mb-3 font-semibold">All posts</h2>
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-slate-500"><tr><th className="py-2">Date</th><th>Post</th><th>Reach</th><th>Likes</th><th>Comments</th><th>Shares</th></tr></thead>
              <tbody>
                {[...posts].reverse().map((p) => (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="py-2 pr-3 whitespace-nowrap">{short(p.when)}</td>
                    <td className="max-w-xs truncate pr-3">{p.viral ? "🔥 " : ""}{p.text || "(no text)"}</td>
                    <td>{num(p.reach)}</td><td>{p.likes}</td><td>{p.comments}</td><td>{p.shares}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      <p className="text-xs text-slate-500">Metrics can take a few hours to appear. A post is marked &ldquo;Viral&rdquo; when it reaches at least 2.5 times the typical post.</p>
      {accs.length > 0 && <LivePulse scope="followers" />}
    </div>
  );
}
