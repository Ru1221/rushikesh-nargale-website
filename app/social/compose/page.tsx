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
      <h1 className="text-2xl font-bold text-navy-900">New post</h1>
      {sp.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{sp.error.replace(/-/g, " ")}</p>}
      <SocialStudio accounts={accs.map((a) => ({ id: a.id, provider: a.provider, name: a.name }))} back="/social" initialText={String(sp.text || "").slice(0, 3000)} />
    </div>
  );
}
