import { ImageResponse } from "next/og";
import sharp from "sharp";

export const dynamic = "force-dynamic";

const PALETTES = [
  ["#07142b", "#0e3a6b", "#38bdf8"],
  ["#1b0b2e", "#4a1d7a", "#f0abfc"],
  ["#06231f", "#0d5c4f", "#5eead4"],
  ["#2b1205", "#7a3410", "#fbbf24"],
];

/** A branded square picture made from text, no outside service needed. Returned as JPEG so Instagram accepts it. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const t = (u.searchParams.get("t") || "AI automation for your business").slice(0, 90);
  const s = (u.searchParams.get("s") || "").slice(0, 120);
  const pick = PALETTES[[...t].reduce((a, c) => a + c.charCodeAt(0), 0) % PALETTES.length];
  const size = t.length > 60 ? 62 : t.length > 35 ? 74 : 88;
  const png = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, color: "#fff", background: `linear-gradient(135deg, ${pick[0]}, ${pick[1]})` }}>
        <div style={{ display: "flex", alignItems: "center", fontSize: 40, fontWeight: 700 }}>
          <div style={{ display: "flex", width: 14, height: 14, borderRadius: 14, background: pick[2], marginRight: 16 }} />
          RushiTech.AI
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: size, fontWeight: 800, lineHeight: 1.1, color: "#fff" }}>{t}</div>
          {s && <div style={{ display: "flex", marginTop: 32, fontSize: 38, lineHeight: 1.3, color: pick[2] }}>{s}</div>}
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#cbd5e1" }}>AI automation · Pune · DM us to start</div>
      </div>
    ),
    { width: 1080, height: 1080 },
  );
  const jpg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 88 }).toBuffer();
  return new Response(new Uint8Array(jpg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" } });
}
