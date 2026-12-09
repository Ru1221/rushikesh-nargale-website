import Link from "next/link";
import { notFound } from "next/navigation";
import { STAGES, SOURCES, eventsOf, oneLead } from "@/lib/social/crm";
import { logActivity, moveLead, removeLead, saveLead } from "../../crm-actions";
import FollowUpBox from "@/components/social/FollowUpBox";
import { timeIST } from "@/lib/time";

export const metadata = { title: "Lead" };
export const dynamic = "force-dynamic";

const ICON: Record<string, string> = { created: "🆕", stage: "➡️", edit: "✏️", note: "📝", call: "📞", message: "💬", meeting: "🤝", followup: "✅" };

export default async function LeadPage(props: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const n = Number(id);
  if (!Number.isInteger(n)) notFound();
  const lead = await oneLead(n);
  if (!lead) notFound();
  const events = await eventsOf(n);
  const fu = lead.follow_up_at ? new Date(new Date(lead.follow_up_at).getTime() + 5.5 * 3600_000).toISOString().slice(0, 16) : "";
  return (
    <div className="space-y-6">
      <Link href="/social/leads" className="text-sm text-cyan-700">← All leads</Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1>{lead.name || "(no name)"}</h1><p className="sp-sub !mb-0">{SOURCES[lead.source] || lead.source} · added {timeIST(lead.created_at)}</p></div>
        <div className="flex flex-wrap gap-1.5">
          {STAGES.map((s) => (
            <form key={s} action={moveLead.bind(null, lead.id, s)}><input type="hidden" name="back" value={`/social/leads/${lead.id}`} /><button className={`sp-pill ${s === lead.stage ? "violet" : ""}`} style={{ cursor: "pointer", border: 0 }}>{s}</button></form>
          ))}
        </div>
      </div>
      {sp.done && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{sp.done}</p>}

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-5">
          <form action={saveLead.bind(null, lead.id)} className="sp-card grid gap-3 sm:grid-cols-2">
            <div><label className="label" htmlFor="name">Name</label><input id="name" name="name" className="input" defaultValue={lead.name} /></div>
            <div><label className="label" htmlFor="contact">Phone, email or @handle</label><input id="contact" name="contact" className="input" defaultValue={lead.contact} /></div>
            <div><label className="label" htmlFor="company">Company</label><input id="company" name="company" className="input" defaultValue={lead.company} /></div>
            <div><label className="label" htmlFor="value">Deal value (₹)</label><input id="value" name="value" type="number" min="0" className="input" defaultValue={lead.value} /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="follow_up">Next follow-up (Indian time)</label><input id="follow_up" name="follow_up" type="datetime-local" className="input" defaultValue={fu} /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="note">Notes</label><textarea id="note" name="note" rows={5} className="input" defaultValue={lead.note} /></div>
            <div className="flex gap-2 sm:col-span-2"><button className="btn btn-primary">Save</button></div>
          </form>
          <FollowUpBox id={lead.id} />
          <form action={removeLead.bind(null, lead.id)}><button className="text-sm text-red-600" data-confirm="Remove this lead and its history?">Remove lead</button></form>
        </div>

        <div className="space-y-5">
          <form action={logActivity.bind(null, lead.id)} className="sp-card space-y-3">
            <h2 className="font-semibold">Log an activity</h2>
            <select name="kind" className="input"><option value="note">Note</option><option value="call">Call</option><option value="message">Message sent</option><option value="meeting">Meeting</option></select>
            <textarea name="body" rows={3} className="input" placeholder="What happened?" required />
            <button className="btn btn-outline-dark">Add to timeline</button>
          </form>
          <div className="sp-card">
            <h2 className="mb-3 font-semibold">Timeline</h2>
            <ul className="space-y-3 text-sm">
              {events.map((e) => (
                <li key={e.id} className="flex gap-3"><span className="mt-1.5 inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: e.kind === "stage" ? "#7a3cff" : e.kind === "followup" ? "#12b76a" : "#0b5cff" }} /><div><p>{e.body}</p><p className="text-xs text-slate-500">{timeIST(e.created_at)}</p></div></li>
              ))}
              {events.length === 0 && <li className="text-slate-500">No activity yet.</li>}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
