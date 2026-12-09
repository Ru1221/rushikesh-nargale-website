import Link from "next/link";
import { hasDb } from "@/lib/db";
import { accounts } from "@/lib/social/store";
import { automationRuns, CADENCES, getAutomation, nextPlanWeek } from "@/lib/social/automation";
import { dateIST, timeIST } from "@/lib/time";
import { prepareWeekNow, saveWeeklyPlan } from "./actions";

export const metadata = { title: "Automation" };

const FEEDBACK = {
  saved: "Weekly plan settings saved.",
  prepared: "Next week’s drafts are ready in Scheduler.",
  "already-prepared": "Next week’s plan is already prepared.",
  "choose-active-accounts": "Choose and save at least one active social account.",
  busy: "A plan is being prepared. Check Run history in a moment.",
  "settings-changed": "Settings changed while the plan was preparing. Try again with the saved settings.",
  retry: "The plan could not finish. Try again from this page.",
} as const;

export default async function AutomationPage({ searchParams }: { searchParams: Promise<{ message?: string }> }) {
  if (!hasDb) return <p className="sp-card">Connect the database to configure automation.</p>;
  const { message } = await searchParams;
  const [config, destinations, runs] = await Promise.all([getAutomation(), accounts(), automationRuns()]);
  const nextWeek = nextPlanWeek().toISOString().slice(0, 10);
  const status = message && Object.hasOwn(FEEDBACK, message) ? FEEDBACK[message as keyof typeof FEEDBACK] : undefined;

  return (
    <div className="space-y-6 max-w-5xl">
      <header className="sp-page-heading">
        <div><h1>Automation</h1><p className="sp-sub !mb-0">Prepare a weekly social media plan and review it before it goes out.</p></div>
        <Link href="/social/scheduler" className="btn btn-outline-dark">Review drafts</Link>
      </header>
      {status && <p role="status" className="sp-card">{status}</p>}
      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <section className="sp-card">
          <div className="sp-panel-heading">
            <h2>Weekly content plan</h2><span className={`sp-pill ${config.enabled ? "green" : "amber"}`}>{config.enabled ? "On" : "Paused"}</span>
          </div>
          <form action={saveWeeklyPlan} className="space-y-4">
            <div><label className="label" htmlFor="auto-focus">Content focus</label><textarea className="input" id="auto-focus" name="focus" rows={2} maxLength={200} defaultValue={config.focus} /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label" htmlFor="auto-count">Drafts per week</label><select className="input" id="auto-count" name="count" defaultValue={config.count}>{CADENCES.map((count) => <option key={count}>{count}</option>)}</select></div>
              <div><label className="label" htmlFor="auto-hour">Suggested publishing time (IST)</label><select className="input" id="auto-hour" name="hour" defaultValue={config.hour}>{Array.from({ length: 24 }, (_, hour) => <option key={hour} value={hour}>{String(hour).padStart(2, "0")}:00</option>)}</select></div>
            </div>
            <fieldset>
              <legend className="label">Social accounts</legend>
              {destinations.length ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  {destinations.map((account) => {
                    const expired = account.expires_at && new Date(account.expires_at).getTime() <= Date.now();
                    return <label key={account.id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2"><input name="target" type="checkbox" value={account.id} defaultChecked={config.targets.includes(account.id) && !expired} disabled={Boolean(expired)} /><span className="capitalize">{account.provider} · {account.name}{expired ? " (reconnect)" : ""}</span></label>;
                  })}
                </div>
              ) : <p className="text-sm text-slate-500">Connect accounts in <Link className="text-cyan-700 underline" href="/social/accounts">Social accounts</Link>.</p>}
            </fieldset>
            <label className="flex items-center gap-2"><input name="enabled" type="checkbox" defaultChecked={config.enabled} />Prepare a new plan every week</label>
            <button className="btn btn-primary">Save settings</button>
          </form>
        </section>
        <section className="sp-card">
          <div className="sp-panel-heading"><h2>Next publishing week</h2></div>
          <p className="text-xl font-bold">{dateIST(nextWeek)}</p>
          <p className="mt-2 text-sm text-slate-600">{runs[0]?.week === nextWeek ? "Drafts are ready for review." : "Drafts appear in Scheduler. Approval is required before publishing."}</p>
          <form className="mt-4" action={prepareWeekNow}><button className="btn btn-outline-dark" disabled={runs[0]?.week === nextWeek}>Prepare draft plan now</button></form>
          <p className="mt-2 text-xs text-slate-500">Uses saved settings. One plan is created for each publishing week.</p>
        </section>
      </div>
      <section className="sp-card">
        <div className="sp-panel-heading"><h2>Run history</h2></div>
        {runs.length ? (
          <ul className="sp-dashboard-list">{runs.map((run) => (
            <li key={run.week}><span className="sp-row-title">Week of {dateIST(run.week)}<small>Prepared {timeIST(run.created_at)} IST</small></span><span className="sp-pill">{run.draft_count} drafts · {run.source === "ai" ? "AI" : "Templates"}</span></li>
          ))}</ul>
        ) : <p className="sp-panel-empty">No weekly plans have run yet.</p>}
      </section>
    </div>
  );
}
