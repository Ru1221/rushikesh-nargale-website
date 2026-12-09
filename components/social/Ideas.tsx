"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { aiIdeas } from "@/app/admin/social-actions";

/** Asks for a week of post ideas; each idea can be turned into a draft in one click. */
export default function Ideas() {
  const [focus, setFocus] = useState("");
  const [lang, setLang] = useState("English");
  const [list, setList] = useState<string[]>([]);
  const [busy, start] = useTransition();
  return (
    <div className="space-y-5 rounded-xl bg-white p-5 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2"><label className="label" htmlFor="focus">Focus of the week</label><input id="focus" className="input" value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="e.g. lead capture and CRM automation" /></div>
        <div><label className="label" htmlFor="ilang">Language</label><select id="ilang" className="input" value={lang} onChange={(e) => setLang(e.target.value)}><option>English</option><option>Hindi</option></select></div>
      </div>
      <button type="button" className="btn btn-primary" disabled={busy} onClick={() => start(async () => setList(await aiIdeas(focus, lang)))}>{busy ? "Thinking…" : "✨ Suggest 7 ideas"}</button>
      {list.length > 0 && (
        <ol className="space-y-2">
          {list.map((idea, i) => (
            <li key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <span>{idea}</span>
              <Link href={`/social/compose?text=${encodeURIComponent(idea)}`} className="text-cyan-700 underline">Write this post</Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
