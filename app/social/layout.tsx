import Link from "next/link";
import "./sp.css";
import { requireAdmin } from "@/lib/auth";
import { logout } from "../admin/actions";
import ConfirmScript from "@/components/admin/ConfirmScript";
import SocialNav from "@/components/social/SocialNav";
import Icon from "@/components/social/Icon";
import { settings } from "@/lib/content";

export const metadata = { title: { default: "Growth panel", template: "%s | Growth panel" }, robots: { index: false, follow: false } };

/** A separate panel for social media and leads. Menu on the left, the demo apps' look. */
export default async function SocialLayout({ children }: { children: React.ReactNode }) {
  const email = await requireAdmin();
  const s = await settings();
  return (
    <div className="sp">
      <div className="sp-shell">
        <aside className="sp-side">
          <div className="sp-brand">
            {s.general.logo && <img src={s.general.logo} alt="RushiTech.AI" />}
            <span className="sp-chip">Growth panel</span>
          </div>
          <nav aria-label="Growth panel" className="sp-nav"><SocialNav /></nav>
          <div className="sp-foot">
            <div className="sp-user">
              <span className="sp-avatar">RN</span>
              <div><b>Rushikesh</b><small>{email}</small></div>
            </div>
            <Link href="/admin" className="sp-link"><Icon name="gear" />Website admin</Link>
            <Link href="/" target="_blank" className="sp-link"><Icon name="globe" />View site</Link>
            <form action={logout}><button className="sp-link w-full"><Icon name="out" />Sign out</button></form>
          </div>
        </aside>
        <main className="sp-main">{children}<ConfirmScript /></main>
      </div>
    </div>
  );
}
