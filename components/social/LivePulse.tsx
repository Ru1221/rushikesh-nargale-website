"use client";
import { useEffect, useRef, useState } from "react";

interface Live { at: string; accounts: { id: number; name: string; network: string; followers: number; media: number }[]; leads: { total: number; open: number; won: number; byStage: Record<string, number> } }
type Card = { key: string; label: string; sub: string; value: number };

const spark = (vals: number[]) => {
  if (vals.length < 2) return "";
  const min = Math.min(...vals), max = Math.max(...vals), span = Math.max(1, max - min);
  return vals.map((v, i) => `${(i * 100) / (vals.length - 1)},${28 - ((v - min) / span) * 24}`).join(" ");
};

/** Numbers that refresh by themselves every few seconds and show whether they went up or down. */
export default function LivePulse({ scope, every = 15 }: { scope: "followers" | "leads"; every?: number }) {
  const [cards, setCards] = useState<Card[]>([]);
  const [delta, setDelta] = useState<Record<string, number>>({});
  const [flash, setFlash] = useState<Record<string, "up" | "down">>({});
  const [hist, setHist] = useState<Record<string, number[]>>({});
  const [err, setErr] = useState(false);
  const [at, setAt] = useState<Date | null>(null);
  const prev = useRef<Record<string, number>>({});
  const base = useRef<Record<string, number>>({});

  useEffect(() => {
    let stop = false;
    const pull = async () => {
      try {
        const r = await fetch("/api/social/live", { cache: "no-store" });
        if (!r.ok) throw new Error();
        const j: Live = await r.json();
        const next: Card[] = scope === "followers"
          ? j.accounts.map((a) => ({ key: `a${a.id}`, label: `${a.network === "instagram" ? "Instagram" : "Facebook"} followers`, sub: a.name, value: a.followers }))
          : [
              { key: "leads", label: "Leads", sub: "in your CRM", value: j.leads.total },
              { key: "open", label: "Open deals", sub: "still in the pipeline", value: j.leads.open },
              { key: "won", label: "Won", sub: "deals closed", value: j.leads.won },
            ];
        if (stop) return;
        const fl: Record<string, "up" | "down"> = {};
        const dl: Record<string, number> = {};
        for (const c of next) {
          if (base.current[c.key] === undefined) base.current[c.key] = c.value;
          dl[c.key] = c.value - base.current[c.key];
          const p = prev.current[c.key];
          if (p !== undefined && p !== c.value) fl[c.key] = c.value > p ? "up" : "down";
          prev.current[c.key] = c.value;
        }
        setCards(next); setDelta(dl); setAt(new Date()); setErr(false);
        setHist((h) => { const n = { ...h }; for (const c of next) n[c.key] = [...(n[c.key] || []), c.value].slice(-30); return n; });
        if (Object.keys(fl).length) { setFlash(fl); setTimeout(() => setFlash({}), 2500); }
      } catch { if (!stop) setErr(true); }
    };
    pull();
    const t = setInterval(pull, every * 1000);
    return () => { stop = true; clearInterval(t); };
  }, [every, scope]);

  return (
    <section>
      <div className="mb-3 flex items-center gap-3">
        <h2 className="text-lg font-semibold">{scope === "followers" ? "Live follower counts" : "Live CRM counts"}</h2>
        <span className={`sp-live ${err ? "off" : ""}`}><i />{err ? "reconnecting…" : "LIVE"}</span>
        {at && <span className="text-xs text-slate-500">updated {at.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })}, refreshes every {every}s</span>}
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {cards.length === 0 && !err && <p className="col-span-full text-sm text-slate-500">{at ? "No accounts reporting follower counts." : "Loading live numbers…"}</p>}
        {cards.map((c) => {
          const d = delta[c.key] || 0;
          return (
            <div key={c.key} className={`sp-card sp-live-card ${flash[c.key] || ""}`}>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{c.label}</p>
              <p className="sp-live-num">{c.value.toLocaleString("en-IN")}{flash[c.key] && <span className={`sp-arrow ${flash[c.key]}`}>{flash[c.key] === "up" ? "▲" : "▼"}</span>}</p>
              <p className="truncate text-xs text-slate-500">{c.sub}</p>
              <p className={`mt-1 text-xs font-semibold ${d > 0 ? "text-green-700" : d < 0 ? "text-red-600" : "text-slate-500"}`}>{d > 0 ? `▲ +${d}` : d < 0 ? `▼ ${d}` : "no change"} <span className="font-normal text-slate-500">since you opened this page</span></p>
              <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="mt-2 h-7 w-full"><polyline fill="none" stroke={d < 0 ? "#f04438" : "#0b5cff"} strokeWidth="2" points={spark(hist[c.key] || [])} /></svg>
            </div>
          );
        })}
      </div>
    </section>
  );
}
