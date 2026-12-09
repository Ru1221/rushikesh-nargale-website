import Link from "next/link";
import { hasDb } from "@/lib/db";
import { accounts, posts } from "@/lib/social/store";
import { configured, dryRun, redirectUri } from "@/lib/social/providers";
import { deletePost, disconnect, retryPost } from "@/app/admin/social-actions";
import SocialStudio from "@/components/admin/SocialStudio";
import { timeIST } from "@/lib/time";

export const metadata = { title: "Social Hub" };
export const dynamic = "force-dynamic";

const NAMES: Record<string, string> = { linkedin: "LinkedIn", facebook: "Facebook", instagram: "Instagram" };
const STATUS: Record<string, string> = { scheduled: "Scheduled", publishing: "Publishing…", published: "Published", partial: "Partly published", failed: "Failed" };

export default async function Social(props: { searchParams: Promise<Record<string, string>> }) {
  const sp = await props.searchParams;
  if (!hasDb) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Connect the database to use the Social Hub.</p>;
  const [accs, list] = await Promise.all([accounts(), posts()]);
  const names = Object.fromEntries(accs.map((a) => [a.id, a]));
  const cards: { key: "linkedin" | "facebook"; title: string; note: string; have: string[] }[] = [
    { key: "linkedin", title: "LinkedIn", note: "Your profile", have: accs.filter((a) => a.provider === "linkedin").map((a) => a.name) },
    { key: "facebook", title: "Facebook and Instagram", note: "Your Pages, and the Instagram accounts linked to them", have: accs.filter((a) => a.provider !== "linkedin").map((a) => `${NAMES[a.provider]}: ${a.name}`) },
  ];
  return (
    <div className="max-w-5xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">Social Hub</h1>
        <p className="mt-1 text-sm text-slate-600">Write, schedule and publish to LinkedIn, Facebook and Instagram through their official connections. Nothing is posted without you pressing the button.</p>
      </div>
      {dryRun() && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Test mode is on: nothing is sent to the real networks.</p>}
      {sp.connected && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Connected.</p>}
      {sp.sent && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Sent to the publisher. The result appears below in a minute.</p>}
      {sp.scheduled && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Scheduled.</p>}
      {sp.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{sp.error.replace(/-/g, " ")}</p>}

      <section className="grid gap-4 sm:grid-cols-2">
        {cards.map((c) => (
          <div key={c.key} className="rounded-xl bg-white p-5 shadow-sm">
            <h2 className="font-semibold">{c.title}</h2>
            <p className="text-sm text-slate-500">{c.note}</p>
            {c.have.length > 0 && <ul className="mt-2 list-disc pl-5 text-sm">{c.have.map((h) => <li key={h}>{h}</li>)}</ul>}
            {configured(c.key) || dryRun() ? (
              <Link href={`/api/social/connect/${c.key}`} prefetch={false} className="btn btn-primary mt-3 !py-2">{c.have.length ? "Connect again" : "Connect"}</Link>
            ) : (
              <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">
                Not set up yet. In Render, add <code>{c.key === "linkedin" ? "LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET" : "META_APP_ID and META_APP_SECRET"}</code>.<br />
                The redirect address to allow in the developer app: <code className="break-all">{redirectUri(c.key)}</code>
              </p>
            )}
          </div>
        ))}
      </section>
      {accs.length > 0 && (
        <details className="text-sm"><summary className="cursor-pointer text-slate-500">Connected accounts ({accs.length})</summary>
          <ul className="mt-2 space-y-1">
            {accs.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-3 rounded border border-slate-200 px-3 py-2">
                <span>{NAMES[a.provider]}: {a.name}{a.expires_at ? <span className="text-slate-500"> · valid until {timeIST(a.expires_at)}</span> : null}</span>
                <form action={disconnect.bind(null, a.id)}><button className="text-red-600">Disconnect</button></form>
              </li>
            ))}
          </ul>
        </details>
      )}

      <SocialStudio accounts={accs.map((a) => ({ id: a.id, provider: a.provider, name: a.name }))} />

      <section>
        <h2 className="mb-3 text-lg font-semibold">Posts</h2>
        {list.length === 0 && <p className="text-sm text-slate-500">No posts yet.</p>}
        <ul className="space-y-3">
          {list.map((p) => (
            <li key={p.id} className="rounded-xl bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="admin-badge">{STATUS[p.status] || p.status}</span>
                <span className="text-xs text-slate-500">{p.scheduled_at ? timeIST(p.scheduled_at) : ""}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm">{p.body.slice(0, 400)}{p.body.length > 400 ? "…" : ""}</p>
              {p.media_url && <p className="mt-1 text-xs text-slate-500">{p.media_kind === "video" ? "🎬" : "🖼️"} {p.media_url}</p>}
              <ul className="mt-2 space-y-1 text-xs">
                {(p.results.length ? p.results : p.targets.map((t) => ({ account: t, name: names[t] ? `${names[t].provider}: ${names[t].name}` : `account ${t}`, ok: null as boolean | null, detail: "" }))).map((r) => (
                  <li key={r.account} className={r.ok === false ? "text-red-600" : r.ok ? "text-green-700" : "text-slate-500"}>{r.ok === false ? "✗" : r.ok ? "✓" : "•"} {r.name}{r.detail ? ` · ${r.detail}` : ""}</li>
                ))}
              </ul>
              <div className="mt-3 flex gap-2">
                {(p.status === "failed" || p.status === "partial") && <form action={retryPost.bind(null, p.id)}><button className="btn btn-outline-dark !py-1 text-sm">Try again</button></form>}
                {p.status !== "publishing" && <form action={deletePost.bind(null, p.id)}><button className="btn btn-outline-dark !py-1 text-sm" data-confirm="Remove this post from the list? It will not be deleted from the networks.">Remove</button></form>}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
