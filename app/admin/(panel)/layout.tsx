import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { logout } from "../actions";
import ConfirmScript from "@/components/admin/ConfirmScript";
import AdminNav from "@/components/admin/AdminNav";
import { settings } from "@/lib/content";
import { hasDb, q } from "@/lib/db";

export const metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false, follow: false } };

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const email = await requireAdmin();
  const s = await settings();
  const fresh = hasDb ? (await q<{ n: number }>("select count(*)::int n from inquiries where status='New' and not archived").catch(() => [{ n: 0 }]))[0].n : 0;
  return (
    <div className="admin site-dark min-h-screen lg:flex">
      <aside className="admin-side lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:overflow-y-auto">
        <div className="flex items-center gap-3 p-4">
          {s.general.logo && <img src={s.general.logo} alt="" className="h-12 w-auto rounded-lg bg-white p-1" />}
          <div className="min-w-0">
            <p className="font-display font-bold text-white">Admin panel</p>
            <p className="truncate text-xs text-slate-400">{email}</p>
          </div>
        </div>
        <nav aria-label="Admin" className="admin-nav">
          <AdminNav fresh={fresh} />
          <div className="admin-group admin-actions">
            <Link href="/" target="_blank" className="admin-link text-cyan-accent">View site ↗</Link>
            <form action={logout}><button className="admin-link w-full text-left">Sign out</button></form>
          </div>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-8">{children}<ConfirmScript /></main>
    </div>
  );
}
