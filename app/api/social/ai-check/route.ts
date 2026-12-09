import { currentAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

/** Admin-only check of the Gemini connection. Shows the status and message, never the key. */
export async function GET() {
  if (!(await currentAdmin())) return new Response("Not allowed", { status: 401 });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return Response.json({ keySet: false });
  const out: Record<string, unknown> = { keySet: true, keyLength: key.length };
  for (const model of [process.env.GEMINI_MODEL || "gemini-2.5-flash", "gemini-2.0-flash"]) {
    try {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Say OK" }] }] }),
        signal: AbortSignal.timeout(15_000),
      });
      const j = await r.json().catch(() => ({}));
      out[model] = { status: r.status, text: j?.candidates?.[0]?.content?.parts?.[0]?.text?.slice(0, 40), error: j?.error?.message?.slice(0, 200) };
    } catch (e) {
      out[model] = { error: String((e as Error).message).slice(0, 200) };
    }
  }
  return Response.json(out);
}
