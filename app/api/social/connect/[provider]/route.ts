import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { currentAdmin } from "@/lib/auth";
import { absUrl } from "@/lib/helpers";
import { authorizeUrl, configured, dryRun, type Provider } from "@/lib/social/providers";
import { saveAccount } from "@/lib/social/store";

export const dynamic = "force-dynamic";

/** Starts "Connect LinkedIn / Facebook": sends the signed-in admin to the provider's consent screen. */
export async function GET(_req: NextRequest, props: { params: Promise<{ provider: string }> }) {
  const { provider } = await props.params;
  if (!(await currentAdmin())) return NextResponse.redirect(absUrl("/admin/login"));
  if (provider !== "linkedin" && provider !== "facebook") return new Response("Not found", { status: 404 });
  const back = (m: string) => NextResponse.redirect(absUrl(`/admin/social?${m}`));
  if (dryRun()) {
    await saveAccount(provider === "linkedin"
      ? { network: "linkedin", externalId: "demo-person", name: "Demo LinkedIn profile", token: "demo", extra: {}, expiresAt: null }
      : { network: "facebook", externalId: "demo-page", name: "Demo Facebook Page", token: "demo", extra: {}, expiresAt: null });
    if (provider === "facebook") await saveAccount({ network: "instagram", externalId: "demo-ig", name: "@demo_account", token: "demo", extra: {}, expiresAt: null });
    return back("connected=1");
  }
  if (!configured(provider as Provider)) return back(`error=${provider}-not-set-up`);
  const state = randomBytes(18).toString("hex");
  const res = NextResponse.redirect(authorizeUrl(provider as Provider, state));
  res.cookies.set("social_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/social", maxAge: 600 });
  return res;
}
