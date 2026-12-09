import Link from "next/link";
import { hasDb } from "@/lib/db";
import { STAGES, SOURCES, allLeads, syncInquiries, type Lead } from "@/lib/social/crm";
import { addLead, addSamples, clearSamples, doneFollowUp, moveLead, pullLeads } from "../crm-actions";
import Icon from "@/components/social/Icon";
import { timeIST } from "@/lib/time";

export const metadata = { title: "Leads and CRM" };
export const dynamic = "force-dynamic";

const COLOR: Record<string, string> = { New: "", Contacted: "violet", Qualified: "amber", Proposal: "amber", Won: "green", Lost: "red" };

function Card({ l }: { l: Lead }) {
  const i = STAGES.indexOf(l.stage);
  const overdue = l.follow_up_at && new Date(l.follow_up_at) < new Date();
  return (
    <div className="sp-lead">
      <Link href={`/social/leads/${l.id}`}><h4>{l.name || "(no name)"}</h4></Link>
      <p>{[l.company, l.contact].filter(Boolean).join(" · ") || "No contact yet"}</p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <span className="sp-pill">{SOURCES[l.source] || l.source}</span>
        {l.ext_id.startsWith("sample-") && <span className="sp-pill amber">Sample</span>}
        {l.value > 0 && <span className="sp-pill green">₹{l.value.toLocaleString("en-IN")}</span>}
        {l.follow_up_at && <span className={`sp-pill ${overdue ? "red" : "amber"}`}>⏰ {timeIST(l.follow_up_at)}</span>}
      </div>
      <div className="sp-move">
        {i > 0 && <form action={moveLead.bind(null, l.id, STAGES[i - 1])}><button>← {STAGES[i - 1]}</button></form>}
        {i < STAGES.length - 1 && <form action={moveLead.bind(null, l.id, STAGES[i + 1])}><button>{STAGES[i + 1]} →</button></form>}
        {l.follow_up_at && <form action={doneFollowUp.bind(null, l.id)}><button>✓ Follow-up done</button></form>}
      </div>
    </div>
  );
}

export default async function Leads(props: { searchParams: Promise<Record<string, string>> }) {
  const sp = await props.searchParams;
  if (!hasDb) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Connect the database to use the CRM.</p>;
  await syncInquiries();
  const all = await allLeads();
  const src = sp.source && sp.source in SOURCES ? sp.source : "";
  const list = src ? all.filter((l) => l.source === src) : all;
  const won = all.filter((l) => l.stage === "Won").length;
  const open = all.filter((l) => !["Won", "Lost"].includes(l.stage));
  const pipeline = open.reduce((a, l) => a + l.value, 0);
  const due = all.filter((l) => l.follow_up_at && new Date(l.follow_up_at) <= new Date(Date.now() + 86_400_000));
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1>Leads and CRM</h1><p className="sp-sub !mb-0">Every enquiry from the website, Instagram comments and your own contacts, in one pipeline.</p></div>
        <form action={pullLeads} className="flex flex-wrap items-end gap-2">
          <div><label className="label" htmlFor="kw">Instagram comment keyword</label><input id="kw" name="keyword" className="input" defaultValue="OFFICE" style={{ width: "9rem" }} /></div>
          <button className="btn btn-primary">⟳ Pull new leads</button>
        </form>
      </div>
      {sp.done && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{sp.done}</p>}
      {sp.error && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{sp.error}</p>}

      {all.some((l) => l.ext_id.startsWith("sample-")) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          <span>Sample leads are showing (marked <b>Sample</b>). They are made-up names for demos, not real customers. Remove them before real use.</span>
          <form action={clearSamples}><button className="btn btn-outline-dark !py-1.5 text-sm">Remove sample leads</button></form>
        </div>
      )}

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {([["Total leads", String(all.length), "users", ""], ["Open pipeline", `₹${pipeline.toLocaleString("en-IN")}`, "money", "violet"], ["Won", String(won), "check", "green"], ["Follow-ups due", String(due.length), "bell", "amber"]] as const).map(([label, v, ic, tone]) => (
          <div key={label} className="sp-card sp-stat"><span className={`sp-ico ${tone}`}><Icon name={ic} /></span><b>{v}</b><span>{label}</span></div>
        ))}
      </section>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-500">Source:</span>
        <Link href="/social/leads" className={`sp-pill ${!src ? "violet" : ""}`}>All</Link>
        {Object.entries(SOURCES).map(([k, v]) => <Link key={k} href={`/social/leads?source=${k}`} className={`sp-pill ${src === k ? "violet" : ""}`}>{v}</Link>)}
      </div>

      <section className="sp-board">
        {STAGES.map((s) => {
          const items = list.filter((l) => l.stage === s);
          return (
            <div key={s} className="sp-col">
              <h3><span>{s}</span><span className={`sp-pill ${COLOR[s]}`}>{items.length}</span></h3>
              {items.map((l) => <Card key={l.id} l={l} />)}
              {items.length === 0 && <div className="sp-ghost">No leads in {s}</div>}
            </div>
          );
        })}
      </section>

      {!all.some((l) => l.ext_id.startsWith("sample-")) && (
        <form action={addSamples} className="sp-card flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">Want to see the pipeline full? Add sample leads for a demo. They are clearly marked <b>Sample</b> and can be removed in one click.</p>
          <button className="btn btn-outline-dark">Load sample leads</button>
        </form>
      )}

      <details className="sp-card">
        <summary className="cursor-pointer font-semibold">➕ Add a lead by hand</summary>
        <form action={addLead} className="mt-4 grid gap-3 sm:grid-cols-3">
          <div><label className="label" htmlFor="n">Name *</label><input id="n" name="name" className="input" required /></div>
          <div><label className="label" htmlFor="c">Phone, email or @handle</label><input id="c" name="contact" className="input" /></div>
          <div><label className="label" htmlFor="co">Company</label><input id="co" name="company" className="input" /></div>
          <div><label className="label" htmlFor="s">Source</label><select id="s" name="source" className="input" defaultValue="manual">{Object.entries(SOURCES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
          <div><label className="label" htmlFor="v">Deal value (₹)</label><input id="v" name="value" type="number" min="0" className="input" /></div>
          <div className="sm:col-span-3"><label className="label" htmlFor="no">Notes</label><textarea id="no" name="note" rows={2} className="input" /></div>
          <div><button className="btn btn-primary">Save lead</button></div>
        </form>
      </details>
      <p className="text-xs text-slate-500">Website enquiries appear here automatically. Instagram DMs need a separate Meta approval, so leads from Instagram come from comments with your keyword for now.</p>
    </div>
  );
}
