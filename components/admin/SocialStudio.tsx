"use client";
import { useState, useTransition } from "react";
import { aiDraft, createPost } from "@/app/admin/social-actions";
import { MediaInput } from "./FieldInputs";
import { cardPath } from "@/lib/social/card";

const NAMES: Record<string, string> = { linkedin: "LinkedIn", facebook: "Facebook", instagram: "Instagram" };

export default function SocialStudio({ accounts, back = "/admin/social", initialText = "", initialWhen = "", showHeading = true }: { accounts: { id: number; provider: string; name: string }[]; back?: string; initialText?: string; initialWhen?: string; showHeading?: boolean }) {
  const [body, setBody] = useState(initialText);
  const [topic, setTopic] = useState("");
  const [lang, setLang] = useState("English");
  const [net, setNet] = useState("LinkedIn");
  const [busy, start] = useTransition();
  const [mode, setMode] = useState<"now" | "schedule">(initialWhen ? "schedule" : "now");

  const draft = () => start(async () => setBody(await aiDraft(topic, net, lang)));

  const draftControls = (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="sm:col-span-2"><label className="label" htmlFor="topic">Topic for the AI draft</label><input id="topic" className="input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. how reception and sales agents share data" /></div>
        <div><label className="label" htmlFor="net">Write for</label><select id="net" className="input" value={net} onChange={(e) => setNet(e.target.value)}><option>LinkedIn</option><option>Instagram</option><option>Facebook</option></select></div>
        <div><label className="label" htmlFor="lang">Language</label><select id="lang" className="input" value={lang} onChange={(e) => setLang(e.target.value)}><option>English</option><option>Hindi</option></select></div>
      </div>
      <button type="button" className="btn btn-outline-dark" onClick={draft} disabled={busy}>{busy ? "Writing…" : "Generate draft"}</button>
    </div>
  );

  const caption = (
    <div>
        <label className="label" htmlFor="body">Post text <span className="text-slate-400">({body.length}/3000)</span></label>
        <textarea id="body" name="body" rows={9} maxLength={3000} className="input" value={body} onChange={(e) => setBody(e.target.value)} required />
      </div>
  );

  return (
    <form action={createPost} className="space-y-5 rounded-xl bg-white p-5 shadow-sm">
      <input type="hidden" name="back" value={back} />
      {showHeading && <h2 className="text-lg font-semibold">New post</h2>}
      {showHeading ? (
        <>{draftControls}{caption}</>
      ) : (
        <>
          {caption}
          <details className="rounded-lg border border-slate-200 p-3">
            <summary className="cursor-pointer font-semibold">Draft with AI</summary>
            <div className="mt-3">{draftControls}</div>
          </details>
        </>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="image">Picture (Instagram needs JPEG)</label><MediaInput name="image" kind="image" /></div>
        <div><label className="label" htmlFor="video">Video / reel (MP4)</label><MediaInput name="video" kind="video" /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="link">Link to share (LinkedIn and Facebook only)</label><input id="link" name="link" className="input" placeholder="https://…" /></div>
      </div>

      <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
        <input type="checkbox" name="autoimage" value="1" defaultChecked className="mt-1" />
        <span><strong>Make a picture automatically</strong> if I did not pick a picture or video. A branded square image is made from the first lines of the post (Instagram needs a picture).</span>
      </label>
      {body.trim() && <img src={cardPath(body)} alt="Preview of the automatic picture" className="h-40 w-40 rounded-lg border object-cover" />}

      <fieldset>
        <legend className="label">Post to</legend>
        {accounts.length === 0 && <p className="text-sm text-slate-500">Connect an account above first.</p>}
        <div className="flex flex-wrap gap-4">
          {accounts.map((a) => (
            <label key={a.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="target" value={a.id} defaultChecked />{NAMES[a.provider]}: {a.name}</label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-wrap items-end gap-4">
        <label className="flex items-center gap-2 text-sm"><input type="radio" name="mode" value="now" checked={mode === "now"} onChange={() => setMode("now")} />Publish now</label>
        <label className="flex items-center gap-2 text-sm"><input type="radio" name="mode" value="schedule" checked={mode === "schedule"} onChange={() => setMode("schedule")} />Schedule (Indian time)</label>
        {mode === "schedule" && <input type="datetime-local" name="when" aria-label="Publishing time (IST)" className="input !w-auto" defaultValue={initialWhen} required />}
      </fieldset>
      <button className="btn btn-primary" disabled={!accounts.length}>{mode === "now" ? "Publish now" : "Schedule post"}</button>
    </form>
  );
}
