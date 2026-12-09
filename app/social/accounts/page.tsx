import Link from "next/link";
import { hasDb } from "@/lib/db";
import { accounts } from "@/lib/social/store";
import { configured, dryRun, redirectUri } from "@/lib/social/providers";
import { disconnect } from "@/app/admin/social-actions";
import { timeIST } from "@/lib/time";

export const metadata = { title: "Social accounts" };
export const dynamic = "force-dynamic";

const NAMES: Record<string, string> = { linkedin: "LinkedIn", facebook: "Facebook", instagram: "Instagram" };

export default async function AccountsPage(props: { searchParams: Promise<Record<string, string>> }) {
  const sp = await props.searchParams;
  if (!hasDb) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Connect the database to use the Social panel.</p>;
  const accs = await accounts();
  const cards: { key: "linkedin" | "facebook"; title: string; note: string; mine: typeof accs }[] = [
    { key: "linkedin", title: "LinkedIn", note: "Your profile", mine: accs.filter((a) => a.provider === "linkedin") },
    { key: "facebook", title: "Facebook and Instagram", note: "Your Page, and the Instagram account linked to it", mine: accs.filter((a) => a.provider !== "linkedin") },
  ];
  return (
    <div className="max-w-4xl space-y-6">
      <div><h1>Social accounts</h1><p className="sp-sub !mb-0">Connect or reconnect profiles for publishing and reporting.</p></div>
      {sp.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{sp.error.replace(/-/g, " ")}</p>}
      <section className="grid gap-4 sm:grid-cols-2">
        {cards.map((c) => (
          <div key={c.key} className="rounded-xl bg-white p-5 shadow-sm">
            <h2 className="font-semibold">{c.title}</h2>
            <p className="text-sm text-slate-500">{c.note}</p>
            <ul className="mt-3 space-y-2 text-sm">
              {c.mine.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 rounded border border-slate-200 px-3 py-2">
                  <span>{NAMES[a.provider]}: {a.name}{a.expires_at ? <span className="text-slate-500"> · valid until {timeIST(a.expires_at)}</span> : null}</span>
                  <form action={disconnect.bind(null, a.id)}><input type="hidden" name="back" value="/social/accounts" /><button className="text-red-600" data-confirm="Disconnect this account?">Disconnect</button></form>
                </li>
              ))}
              {c.mine.length === 0 && <li className="text-slate-500">Not connected yet.</li>}
            </ul>
            {configured(c.key) || dryRun() ? (
              <Link href={`/api/social/connect/${c.key}`} prefetch={false} className="btn btn-primary mt-3 !py-2">{c.mine.length ? "Connect again" : "Connect"}</Link>
            ) : (
              <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                Not set up yet. In Render add <code>{c.key === "linkedin" ? "LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET" : "META_APP_ID and META_APP_SECRET"}</code>.<br />
                Redirect address: <code className="break-all">{redirectUri(c.key)}</code>
              </p>
            )}
          </div>
        ))}
      </section>
      <p className="text-xs text-slate-500">LinkedIn access lasts about 60 days, then use Connect again. Instagram needs a Professional account linked to the Facebook Page.</p>
    </div>
  );
}
