import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { logout } from "../admin/actions";
import ConfirmScript from "@/components/admin/ConfirmScript";
import SocialNav from "@/components/social/SocialNav";
import { settings } from "@/lib/content";

export const metadata = { title: { default: "Social panel", template: "%s | Social panel" }, robots: { index: false, follow: false } };

/** A separate panel just for social media. It uses the same admin sign-in. */
export default async function SocialLayout({ children }: { children: React.ReactNode }) {
  const email = await requireAdmin();
  const s = await settings();
  return (
    <div className="admin site-dark min-h-screen lg:flex">
      <aside className="admin-side lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0 lg:overflow-y-auto">
        <div className="flex items-center gap-3 p-4">
          {s.general.logo && <img src={s.general.logo} alt="" className="h-12 w-auto rounded-lg bg-white p-1" />}
          <div className="min-w-0">
            <p className="font-display font-bold text-white">Social panel</p>
            <p className="truncate text-xs text-slate-400">{email}</p>
          </div>
        </div>
        <nav aria-label="Social panel" className="admin-nav">
          <SocialNav />
          <div className="admin-group admin-actions">
            <Link href="/admin" className="admin-link">← Website admin</Link>
            <Link href="/" target="_blank" className="admin-link text-cyan-accent">View site ↗</Link>
            <form action={logout}><button className="admin-link w-full text-left">Sign out</button></form>
          </div>
        </nav>
      </aside>
      <main className="min-w-0 flex-1 p-4 sm:p-8">{children}<ConfirmScript /></main>
    </div>
  );
}
