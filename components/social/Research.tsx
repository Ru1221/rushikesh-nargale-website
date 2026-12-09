"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { checkRival, runResearch } from "@/app/social/planner-actions";
import type { Rival } from "@/lib/social/research";

const bold = (t: string) => t.split(/\*\*/).map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p));

/** Topic research with AI, and a one-click check of a competitor's public numbers. */
export function TopicResearch() {
  const [topic, setTopic] = useState("");
  const [out, setOut] = useState<{ text: string; live: boolean } | null>(null);
  const [busy, start] = useTransition();
  return (
    <div className="sp-card space-y-3">
      <h2 className="font-semibold">🔎 Topic research</h2>
      <p className="text-sm text-slate-500">Type a topic. You get what people are asking, post angles, hashtags and the best format, written for your company.</p>
      <div className="flex flex-wrap gap-2">
        <input className="input !w-auto min-w-[14rem] flex-1" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. WhatsApp automation for shops" />
        <button className="btn btn-primary" disabled={busy} onClick={() => start(async () => setOut(await runResearch(topic)))}>{busy ? "Researching…" : "Research"}</button>
      </div>
      {out && (
        <>
          <span className={`sp-pill ${out.live ? "green" : "amber"}`}>{out.live ? "Checked with Google Search" : "AI answer"}</span>
          <div className="space-y-1 rounded-xl bg-slate-50 p-4 text-sm leading-relaxed">{out.text.split("\n").map((l, i) => { const t = l.trim(); if (!t) return <div key={i} className="h-2" />; if (/^#{1,4}\s/.test(t)) return <h3 key={i} className="pt-2 font-bold">{bold(t.replace(/^#+\s*/, ""))}</h3>; if (/^[*-]\s/.test(t)) return <p key={i} className="pl-4">• {bold(t.replace(/^[*-]\s+/, ""))}</p>; return <p key={i}>{bold(t)}</p>; })}</div>
          <Link href={`/social/compose?text=${encodeURIComponent(out.text.split("\n").find((l) => l.trim().length > 25) || topic)}`} className="text-sm text-cyan-700">Write a post from this →</Link>
        </>
      )}
    </div>
  );
}

export function RivalRow({ handle }: { handle: string }) {
  const [r, setR] = useState<Rival | null>(null);
  const [busy, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm">
      <b>@{handle}</b>
      <button className="btn btn-outline-dark !py-1 text-xs" disabled={busy} onClick={() => start(async () => setR(await checkRival(handle)))}>{busy ? "Checking…" : r ? "Refresh" : "Check numbers"}</button>
      {r && !r.ok && <span className="text-amber-800">{r.error}</span>}
      {r?.ok && (
        <span className="text-slate-600">
          👥 <b>{r.followers?.toLocaleString("en-IN")}</b> followers · 🖼 {r.posts} posts · {r.recent} in the last 30 days · avg ❤ {r.avgLikes} · 💬 {r.avgComments}
          {r.best && <> · best post: <a className="text-cyan-700 underline" href={r.best.url} target="_blank" rel="noreferrer">{r.best.likes} likes</a></>}
        </span>
      )}
    </div>
  );
}
