import Link from "next/link";
import "./sp.css";
import { requireAdmin } from "@/lib/auth";
import { logout } from "../admin/actions";
import ConfirmScript from "@/components/admin/ConfirmScript";
import SocialNav from "@/components/social/SocialNav";
import { settings } from "@/lib/content";

export const metadata = { title: { default: "Growth panel", template: "%s | Growth panel" }, robots: { index: false, follow: false } };

/** A separate panel for social media and leads. It uses the same admin sign-in and the demo apps' look. */
export default async function SocialLayout({ children }: { children: React.ReactNode }) {
  const email = await requireAdmin();
  const s = await settings();
  return (
    <div className="sp">
      <header className="sp-top">
        {s.general.logo && <img src={s.general.logo} alt="RushiTech.AI" />}
        <span className="sp-chip">Growth panel</span>
        <nav aria-label="Growth panel" className="sp-nav"><SocialNav /></nav>
        <div className="sp-user">
          <div><b className="text-sm">Rushikesh</b><small>{email}</small></div>
          <span className="sp-avatar">RN</span>
          <Link href="/admin" className="sp-link" title="Website admin">⚙️</Link>
          <form action={logout}><button className="sp-link" title="Sign out">⎋</button></form>
        </div>
      </header>
      <main className="sp-main">{children}<ConfirmScript /></main>
    </div>
  );
}
