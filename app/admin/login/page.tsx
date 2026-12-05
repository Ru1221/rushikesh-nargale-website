import Link from "next/link";
import { redirect } from "next/navigation";
import { adminConfigured, currentAdmin } from "@/lib/auth";
import { settings } from "@/lib/content";
import { GALLERY_VERSION } from "@/lib/gallery";
import LoginForm from "./LoginForm";

export const metadata = { title: "Admin login", robots: { index: false } };

export default async function Login() {
  if (await currentAdmin()) redirect("/admin");
  const s = await settings();
  return (
    <div className="admin site-dark admin-login" style={{ backgroundImage: `linear-gradient(rgba(14,10,7,.72), rgba(14,10,7,.9)), url(/gallery/stop-0.webp?v=${GALLERY_VERSION})` }}>
      <div className="admin-login-card">
        {s.general.logo && <img src={s.general.logo} alt={s.general.siteName} className="mx-auto mb-5 h-20 w-auto rounded-xl bg-white p-2" />}
        <h1 className="text-center text-xl font-bold text-navy-900">Admin login</h1>
        {!adminConfigured() && (
          <p role="alert" className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            Admin is not configured. Set <code>ADMIN_EMAIL</code>, <code>ADMIN_PASSWORD</code> and <code>SESSION_SECRET</code> (16+ characters) in the environment.
          </p>
        )}
        <LoginForm />
        <p className="mt-4 text-center text-sm"><Link href="/" className="text-brand">← Back to the website</Link></p>
      </div>
    </div>
  );
}
