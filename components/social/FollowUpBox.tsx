"use client";
import { useState, useTransition } from "react";
import { suggestFollowUp } from "@/app/social/crm-actions";

/** Writes a follow-up message with AI. Copy it and send it yourself on WhatsApp, Instagram, LinkedIn or email. */
export default function FollowUpBox({ id }: { id: number }) {
  const [text, setText] = useState("");
  const [channel, setChannel] = useState("WhatsApp");
  const [lang, setLang] = useState("English");
  const [busy, start] = useTransition();
  const [copied, setCopied] = useState(false);
  return (
    <div className="sp-card space-y-3">
      <h2 className="font-semibold">✨ Follow-up message</h2>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label" htmlFor="ch">Channel</label><select id="ch" className="input" value={channel} onChange={(e) => setChannel(e.target.value)}><option>WhatsApp</option><option>Instagram DM</option><option>LinkedIn</option><option>Email</option></select></div>
        <div><label className="label" htmlFor="fl">Language</label><select id="fl" className="input" value={lang} onChange={(e) => setLang(e.target.value)}><option>English</option><option>Hindi</option></select></div>
      </div>
      <button type="button" className="btn btn-outline-dark" disabled={busy} onClick={() => start(async () => { setText(await suggestFollowUp(id, channel, lang)); setCopied(false); })}>{busy ? "Writing…" : "Write with AI"}</button>
      {text && (
        <>
          <textarea className="input" rows={6} value={text} onChange={(e) => setText(e.target.value)} />
          <button type="button" className="btn btn-primary" onClick={async () => { await navigator.clipboard.writeText(text); setCopied(true); }}>{copied ? "Copied ✓" : "Copy message"}</button>
        </>
      )}
    </div>
  );
}
