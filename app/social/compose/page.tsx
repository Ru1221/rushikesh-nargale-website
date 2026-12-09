import Link from "next/link";
import { hasDb } from "@/lib/db";
import { accounts } from "@/lib/social/store";
import SocialStudio from "@/components/admin/SocialStudio";

export const metadata = { title: "New post" };
export const dynamic = "force-dynamic";

export default async function Compose(props: { searchParams: Promise<Record<string, string>> }) {
  const sp = await props.searchParams;
  if (!hasDb) return <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Connect the database to use the Social panel.</p>;
  const accs = await accounts();
  return (
    <div className="max-w-4xl space-y-6">
      <header className="sp-page-heading">
        <div><h1>New post</h1><p className="sp-sub !mb-0">Choose where to post, then publish now or select a time.</p></div>
        <Link href="/social/scheduler" className="btn btn-outline-dark">Open scheduler</Link>
      </header>
      {!accs.length && <p className="sp-card">Connect a social account to publish. <Link className="text-cyan-700 underline" href="/social/accounts">Manage accounts</Link></p>}
      {sp.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{sp.error.replace(/-/g, " ")}</p>}
      <SocialStudio accounts={accs.map((a) => ({ id: a.id, provider: a.provider, name: a.name }))} back="/social" showHeading={false} initialText={String(sp.text || "").slice(0, 3000)} initialWhen={/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(sp.when || "") ? sp.when : ""} />
    </div>
  );
}
