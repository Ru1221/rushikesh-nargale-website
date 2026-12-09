import { getCompany } from "@/lib/social/company";
import { saveCompanyAction } from "../planner-actions";

export const metadata = { title: "Company profile" };
export const dynamic = "force-dynamic";

const FIELDS: [string, string, string, boolean][] = [
  ["name", "Company name", "", false],
  ["tagline", "One-line tagline", "", false],
  ["city", "City", "", false],
  ["website", "Website", "", false],
  ["about", "About the company", "Two or three sentences. The AI uses this in every post.", true],
  ["services", "What you sell", "List your main services.", true],
  ["audience", "Who you talk to", "Your ideal customer.", true],
  ["voice", "How you sound", "Friendly, formal, simple words, emojis or not.", true],
  ["hashtags", "Usual hashtags", "Up to 5, they are added to posts.", false],
  ["cta", "Call to action", "What you ask people to do at the end.", false],
];

export default async function Company(props: { searchParams: Promise<Record<string, string>> }) {
  const sp = await props.searchParams;
  const c = await getCompany();
  return (
    <div className="max-w-3xl space-y-6">
      <div><h1>Company profile</h1><p className="sp-sub !mb-0">Tell the panel about your company once. Every AI post, idea, plan and follow-up message then sounds like you.</p></div>
      {sp.done && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{sp.done}</p>}
      <form action={saveCompanyAction} className="sp-card grid gap-4 sm:grid-cols-2">
        {FIELDS.map(([k, label, help, big]) => (
          <div key={k} className={big ? "sm:col-span-2" : ""}>
            <label className="label" htmlFor={k}>{label}</label>
            {big ? <textarea id={k} name={k} rows={3} className="input" defaultValue={(c as any)[k]} /> : <input id={k} name={k} className="input" defaultValue={(c as any)[k]} />}
            {help && <p className="mt-1 text-xs text-slate-500">{help}</p>}
          </div>
        ))}
        <div className="sm:col-span-2"><button className="btn btn-primary">Save company profile</button></div>
      </form>
    </div>
  );
}
