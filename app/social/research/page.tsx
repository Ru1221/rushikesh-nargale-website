import { hasDb } from "@/lib/db";
import { competitors } from "@/lib/social/research";
import { addCompetitor, removeCompetitor } from "../planner-actions";
import { RivalRow, TopicResearch } from "@/components/social/Research";

export const metadata = { title: "Research" };
export const dynamic = "force-dynamic";

export default async function Research() {
  const list = hasDb ? await competitors().catch(() => []) : [];
  return (
    <div className="max-w-4xl space-y-6">
      <div><h1>Research</h1><p className="sp-sub !mb-0">Find what to post about and see how other businesses are doing.</p></div>
      <TopicResearch />
      <section className="sp-card space-y-4">
        <h2 className="font-semibold">🏁 Competitor watch</h2>
        <p className="text-sm text-slate-500">Add other business Instagram accounts. You see their followers, how often they post and how many likes they get. Only business or creator accounts can be checked, and only public numbers.</p>
        <form action={addCompetitor} className="flex flex-wrap gap-2"><input name="handle" className="input !w-auto min-w-[14rem] flex-1" placeholder="Instagram handle, e.g. zoho" /><button className="btn btn-outline-dark">Add</button></form>
        {list.length === 0 && <p className="text-sm text-slate-500">No competitors added yet.</p>}
        <ul className="space-y-3">
          {list.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
              <RivalRow handle={c.handle} />
              <form action={removeCompetitor.bind(null, c.id)}><button className="text-xs text-red-600">Remove</button></form>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
