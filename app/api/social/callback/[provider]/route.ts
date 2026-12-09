import { NextRequest, NextResponse } from "next/server";
import { currentAdmin } from "@/lib/auth";
import { absUrl } from "@/lib/helpers";
import { exchange, type Provider } from "@/lib/social/providers";
import { saveAccount } from "@/lib/social/store";

export const dynamic = "force-dynamic";

/** The provider sends the admin back here with a code; it is traded for tokens that are stored encrypted. */
export async function GET(req: NextRequest, props: { params: Promise<{ provider: string }> }) {
  const { provider } = await props.params;
  const back = (m: string) => NextResponse.redirect(absUrl(`/admin/social?${m}`));
  if (!(await currentAdmin())) return NextResponse.redirect(absUrl("/admin/login"));
  if (provider !== "linkedin" && provider !== "facebook") return new Response("Not found", { status: 404 });
  const url = new URL(req.url);
  const state = req.cookies.get("social_state")?.value;
  if (url.searchParams.get("error")) return back(`error=${encodeURIComponent(url.searchParams.get("error_description") || url.searchParams.get("error") || "denied")}`);
  const code = url.searchParams.get("code");
  if (!code || !state || state !== url.searchParams.get("state")) return back("error=the-connection-could-not-be-checked-try-again");
  try {
    const found = await exchange(provider as Provider, code);
    if (!found.length) return back("error=no-pages-found-the-facebook-login-must-allow-your-page");
    for (const f of found) await saveAccount(f);
    const res = back(`connected=${found.length}`);
    res.cookies.delete({ name: "social_state", path: "/api/social" });
    return res;
  } catch (e) {
    return back(`error=${encodeURIComponent(String((e as Error).message).slice(0, 200))}`);
  }
}
