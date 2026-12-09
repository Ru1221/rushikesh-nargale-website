import { currentAdmin } from "@/lib/auth";
import { liveNumbers } from "@/lib/social/live";

export const dynamic = "force-dynamic";

/** Admin-only live numbers for the panel. The page asks for them every few seconds. */
export async function GET() {
  if (!(await currentAdmin())) return new Response("Not allowed", { status: 401 });
  return Response.json(await liveNumbers(), { headers: { "Cache-Control": "no-store" } });
}
