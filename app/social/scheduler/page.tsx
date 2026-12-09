import Link from "next/link";
import { hasDb } from "@/lib/db";
import { accounts, posts } from "@/lib/social/store";
import { insightsFor, bestTimes } from "@/lib/social/insights";
import { approveAll, approvePost, editDraft, planWeek } from "../planner-actions";
import { deletePost } from "@/app/admin/social-actions";
import { timeIST } from "@/lib/time";

export const metadata = { title: "Scheduler" };
export const dynamic = "force-dynamic";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const hh = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;
const ist = (iso: string | Date) => new Date(new Date(iso).getTime() + 5.5 * 3600_000);

export default async function Scheduler(props: { searchParams: Promise<Record<string, string>> }) {
  const sp = await props.searchParams;
  if (!hasDb) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Connect the database first.</p>;
  const [accs, list] = await Promise.all([accounts(), posts()]);
  const ig = accs.find((a) => a.provider === "instagram");
  const data = ig ? await insightsFor(ig.id) : null;
  const best = data ? bestTimes(data.posts) : { hours: [], days: [] };
  const topHours = best.hours.filter((h) => h.n >= 1).slice(0, 3).map((h) => h.key);
  const hours = topHours.length ? topHours : [10, 13, 19];

  const now = ist(new Date());
  const [y, m] = /^\d{4}-\d{2}$/.test(sp.m || "") ? sp.m.split("-").map(Number) : [now.getUTCFullYear(), now.getUTCMonth() + 1];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = first.getUTCDay();
  const prev = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 7);
  const byDay = new Map<number, typeof list>();
  for (const p of list) {
    const d = ist(p.scheduled_at || p.created_at);
    if (d.getUTCFullYear() === y && d.getUTCMonth() + 1 === m) byDay.set(d.getUTCDate(), [...(byDay.get(d.getUTCDate()) || []), p]);
  }
  const drafts = list.filter((p) => p.status === "draft").sort((a, b) => +new Date(a.scheduled_at!) - +new Date(b.scheduled_at!));
  const queue = list.filter((p) => p.status === "scheduled").sort((a, b) => +new Date(a.scheduled_at!) - +new Date(b.scheduled_at!));
  const tone = (s: string) => (s === "published" ? "green" : s === "failed" || s === "partial" ? "red" : s === "draft" ? "amber" : "");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1>Scheduler</h1><p className="sp-sub !mb-0">Review drafts, set publishing dates, and check your scheduled queue.</p></div>
        <Link href="/social/compose" className="btn btn-primary">New post</Link>
      </div>
      {sp.done && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{sp.done}</p>}
      {sp.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{sp.error}</p>}

      <section className="sp-card scroll-mt-4" id="upcoming">
        <h2 className="mb-3 font-semibold">Scheduled queue ({queue.length})</h2>
        {queue.length === 0 && <p className="text-sm text-slate-500">Nothing scheduled yet.</p>}
        <ul className="space-y-2 text-sm">{queue.slice(0, 8).map((p) => <li key={p.id} className="flex flex-wrap items-center gap-2"><span className="sp-pill">{timeIST(p.scheduled_at!)}</span><span className="truncate">{p.body.replace(/\s+/g, " ").slice(0, 90)}</span></li>)}</ul>
      </section>

      {drafts.length > 0 && (
        <section className="sp-card">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Drafts to review ({drafts.length})</h2>
            <form action={approveAll}><button className="btn btn-primary !py-2">Approve all</button></form>
          </div>
          <ul className="space-y-3">
            {drafts.map((p) => (
              <li key={p.id} className="rounded-xl border border-slate-200 p-3">
                <form action={editDraft.bind(null, p.id)} className="space-y-2">
                  <textarea name="body" aria-label="Draft text" rows={4} className="input" defaultValue={p.body} />
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="text-xs text-slate-500" htmlFor={`draft-time-${p.id}`}>Publishing time (IST)</label>
                    <input id={`draft-time-${p.id}`} type="datetime-local" name="when" className="input !w-auto" defaultValue={p.scheduled_at ? ist(p.scheduled_at).toISOString().slice(0, 16) : ""} />
                    <button className="btn btn-outline-dark !py-1.5 text-sm">Save changes</button>
                  </div>
                </form>
                <div className="mt-2 flex gap-2">
                  <form action={approvePost.bind(null, p.id)}><button className="btn btn-primary !py-1.5 text-sm">✓ Approve</button></form>
                  <form action={deletePost.bind(null, p.id)}><input type="hidden" name="back" value="/social/scheduler" /><button className="btn btn-outline-dark !py-1.5 text-sm" data-confirm="Delete this draft?">Delete</button></form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="sp-card">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">{first.toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}</h2>
          <div className="flex gap-2 text-sm"><Link className="btn btn-outline-dark !py-1.5" href={`/social/scheduler?m=${prev}`} aria-label="Previous month">←</Link><Link className="btn btn-outline-dark !py-1.5" href="/social/scheduler">Today</Link><Link className="btn btn-outline-dark !py-1.5" href={`/social/scheduler?m=${next}`} aria-label="Next month">→</Link></div>
        </div>
        <div className="sp-cal">
          {DAYS.map((d) => <div key={d} className="sp-cal-h">{d}</div>)}
          {Array.from({ length: lead }).map((_, i) => <div key={`b${i}`} className="sp-cal-c off" />)}
          {Array.from({ length: days }).map((_, i) => {
            const d = i + 1;
            const items = byDay.get(d) || [];
            const isToday = d === now.getUTCDate() && m === now.getUTCMonth() + 1 && y === now.getUTCFullYear();
            const ymd = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            return (
              <div key={d} className={`sp-cal-c ${isToday ? "today" : ""}`}>
                <Link href={`/social/compose?when=${ymd}T${String(hours[0]).padStart(2, "0")}:00`} className="sp-cal-d" title="Schedule a post on this day">{d}</Link>
                {items.slice(0, 3).map((p) => <Link key={p.id} href={`/social/posts#post-${p.id}`} className={`sp-cal-p ${tone(p.status)}`} title={p.body.slice(0, 120)}>{p.body.replace(/\s+/g, " ").slice(0, 22)}</Link>)}
                {items.length > 3 && <span className="text-[10px] text-slate-500">+{items.length - 3} more</span>}
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-slate-500">Click a date number to schedule a post on that day. Blue is scheduled, green is published, orange is a draft, red needs attention.</p>
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        <div className="sp-card lg:col-span-2">
          <h2 className="mb-1 font-semibold">Plan a week with AI</h2>
          <p className="mb-3 text-sm text-slate-500">Create seven drafts in your company voice, then review and approve them.</p>
          <form action={planWeek} className="flex flex-wrap items-end gap-3">
            <input type="hidden" name="hours" value={hours.join(",")} />
            <div className="min-w-[14rem] flex-1"><label className="label" htmlFor="focus">Focus of the week (optional)</label><input id="focus" name="focus" className="input" placeholder="e.g. lead capture and CRM" /></div>
            <button className="btn btn-primary" disabled={!accs.length}>Write 7 drafts</button>
          </form>
        </div>
        <div className="sp-card">
          <h2 className="mb-2 font-semibold">Suggested posting times</h2>
          <p className="mb-2 text-sm text-slate-500">{topHours.length ? "From your own Instagram posts (Indian time):" : "Not enough data yet, so a good starting plan:"}</p>
          <div className="flex flex-wrap gap-2">{hours.map((h) => <span key={h} className="sp-pill green">{hh(h)}</span>)}</div>
          {best.days.length > 0 && <p className="mt-3 text-sm text-slate-600">Best day: <b>{DAYS[best.days[0].key]}</b></p>}
        </div>
      </section>

    </div>
  );
}
