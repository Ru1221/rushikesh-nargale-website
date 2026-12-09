import { q } from "../db";
import { tokenOf, accounts } from "./store";
import { companyContext } from "./company";

export const STAGES = ["New", "Contacted", "Qualified", "Proposal", "Won", "Lost"] as const;
export type Stage = (typeof STAGES)[number];
export const SOURCES: Record<string, string> = {
  website: "Website", instagram: "Instagram", facebook: "Facebook", linkedin: "LinkedIn", whatsapp: "WhatsApp", referral: "Referral", manual: "Added by hand",
};

export interface Lead {
  id: number; name: string; contact: string; company: string; source: string; ext_id: string; stage: Stage;
  value: number; note: string; follow_up_at: string | null; created_at: string; updated_at: string;
}
export interface LeadEvent { id: number; lead_id: number; kind: string; body: string; created_at: string }

const COLS = "id, name, contact, company, source, ext_id, stage, value, note, follow_up_at, created_at, updated_at";

export const allLeads = () => q<Lead>(`select ${COLS} from leads order by updated_at desc limit 500`);
export const oneLead = async (id: number) => (await q<Lead>(`select ${COLS} from leads where id=$1`, [id]))[0];
export const eventsOf = (id: number) => q<LeadEvent>("select id, lead_id, kind, body, created_at from lead_events where lead_id=$1 order by created_at desc limit 100", [id]);

export async function addEvent(leadId: number, kind: string, body: string) {
  await q("insert into lead_events (lead_id, kind, body) values ($1,$2,$3)", [leadId, kind, body.slice(0, 2000)]);
  await q("update leads set updated_at=now() where id=$1", [leadId]);
}

/** Creates a lead unless the same source and id already exist. Returns true when a new one was made. */
export async function upsertLead(l: { name: string; contact?: string; company?: string; source: string; ext_id?: string; note?: string; value?: number }): Promise<boolean> {
  const r = await q<{ id: number }>(
    `insert into leads (name, contact, company, source, ext_id, note, value) values ($1,$2,$3,$4,$5,$6,$7)
     on conflict (source, ext_id) where ext_id <> '' do nothing returning id`,
    [l.name.slice(0, 120), (l.contact || "").slice(0, 160), (l.company || "").slice(0, 120), l.source, l.ext_id || "", (l.note || "").slice(0, 1000), l.value || 0],
  );
  if (r[0]) await addEvent(r[0].id, "created", `Lead captured from ${SOURCES[l.source] || l.source}.`);
  return !!r[0];
}

/** Website enquiries become leads automatically. */
export async function syncInquiries(): Promise<number> {
  const rows = await q<{ id: number; full_name: string; email: string; phone: string; company: string; service: string; message: string; budget: string }>(
    "select id, full_name, email, phone, company, service, message, budget from inquiries where not archived order by id desc limit 200",
  ).catch(() => []);
  let made = 0;
  for (const i of rows) {
    const note = [i.service && `Service: ${i.service}`, i.budget && `Budget: ${i.budget}`, i.message].filter(Boolean).join("\n");
    if (await upsertLead({ name: i.full_name, contact: [i.email, i.phone].filter(Boolean).join(" · "), company: i.company, source: "website", ext_id: `inq-${i.id}`, note })) made++;
  }
  return made;
}

const GRAPH = "https://graph.facebook.com/v21.0";

/** Instagram comments that contain the keyword become leads. Needs the comments permission. */
export async function pullInstagramComments(keyword: string): Promise<{ made: number; checked: number; error?: string }> {
  const word = keyword.trim().toLowerCase();
  const ig = (await accounts()).find((a) => a.provider === "instagram");
  if (!ig) return { made: 0, checked: 0, error: "Connect an Instagram account first." };
  const t = await tokenOf(ig.id);
  if (!t) return { made: 0, checked: 0, error: "Instagram account not found." };
  let made = 0, checked = 0;
  try {
    const media = await (await fetch(`${GRAPH}/${t.externalId}/media?${new URLSearchParams({ fields: "id,permalink", limit: "15", access_token: t.token })}`)).json();
    if (media.error) return { made, checked, error: String(media.error.message).slice(0, 200) };
    for (const m of media.data || []) {
      const c = await (await fetch(`${GRAPH}/${m.id}/comments?${new URLSearchParams({ fields: "id,text,username,timestamp", limit: "50", access_token: t.token })}`)).json();
      if (c.error) return { made, checked, error: /permission|\(#10\)|\(#200\)/i.test(String(c.error.message)) ? "Instagram comments need one more permission. Use Connect again on the Accounts page." : String(c.error.message).slice(0, 200) };
      for (const cm of c.data || []) {
        checked++;
        const text = String(cm.text || "");
        if (word && !text.toLowerCase().includes(word)) continue;
        if (await upsertLead({ name: `@${cm.username}`, contact: `instagram.com/${cm.username}`, source: "instagram", ext_id: `ig-${cm.id}`, note: `Commented: "${text.slice(0, 300)}"\n${m.permalink || ""}` })) made++;
      }
    }
  } catch (e) {
    return { made, checked, error: String((e as Error).message).slice(0, 200) };
  }
  return { made, checked };
}

/** A short follow-up message for a lead, written by Gemini when a key is set. */
export async function followUpText(l: Lead, channel: string, language: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  const first = (l.name || "there").replace(/^@/, "").split(" ")[0];
  if (key) {
    try {
      const prompt = [
        await companyContext(),
        `Write a short ${channel} follow-up message in ${language} from Rushikesh to a lead.`,
        `Lead: ${l.name}${l.company ? `, ${l.company}` : ""}. Stage: ${l.stage}. Came from: ${SOURCES[l.source] || l.source}. Notes: ${l.note.slice(0, 400) || "none"}.`,
        "Friendly, human, 2 to 4 short lines, one clear next step (a quick call or the booking page https://rushitech-ai.onrender.com/book-consultation). No made-up facts, prices or client names.",
        "Return only the message.",
      ].join("\n");
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(process.env.GEMINI_MODEL || "gemini-2.5-flash")}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 400, temperature: 0.7 } }),
        signal: AbortSignal.timeout(20_000),
      });
      const text = String((await res.json())?.candidates?.[0]?.content?.parts?.[0]?.text || "").trim();
      if (text) return text.slice(0, 1200);
    } catch {}
  }
  return language === "Hindi"
    ? `नमस्ते ${first}! RushiTech.AI कडून ऋषिकेश. तुमच्या AI automation च्या चौकशीबद्दल बोलायला आवडेल. १० मिनिटांचा कॉल कधी सोयीचा आहे? https://rushitech-ai.onrender.com/book-consultation`
    : `Hi ${first}, this is Rushikesh from RushiTech.AI. Thanks for your interest in AI automation. Would a quick 10 minute call this week suit you? You can pick a time here: https://rushitech-ai.onrender.com/book-consultation`;
}

/** Realistic-looking SAMPLE leads for demos. Every one is marked "Sample" and can be removed in one click. */
const SAMPLES: { name: string; company: string; contact: string; source: string; stage: Stage; value: number; note: string; days: number | null }[] = [
  { name: "Amit Deshmukh", company: "Deshmukh Traders", contact: "+91 98xxxxxx01", source: "instagram", stage: "New", value: 40000, note: "Commented OFFICE on the AI Office reel.", days: null },
  { name: "Neha Kulkarni", company: "Kulkarni Clinic", contact: "neha@sample.example", source: "website", stage: "New", value: 60000, note: "Asked about appointment reminders on WhatsApp.", days: 1 },
  { name: "Rahul Patil", company: "Patil Constructions", contact: "+91 98xxxxxx03", source: "linkedin", stage: "Contacted", value: 120000, note: "Wants tender tracking automation.", days: 0 },
  { name: "Sneha Joshi", company: "Joshi Coaching Classes", contact: "@sneha.joshi.sample", source: "instagram", stage: "Contacted", value: 35000, note: "Interested in lead capture from Instagram.", days: 2 },
  { name: "Vikram Shah", company: "Shah Logistics", contact: "vikram@sample.example", source: "website", stage: "Qualified", value: 150000, note: "Needs accounts and dispatch automation. Budget confirmed.", days: 1 },
  { name: "Pooja Nair", company: "Nair Boutique", contact: "+91 98xxxxxx06", source: "facebook", stage: "Proposal", value: 55000, note: "Proposal sent for catalogue and order follow-up bot.", days: 3 },
  { name: "Sandeep More", company: "More Agro Services", contact: "sandeep@sample.example", source: "referral", stage: "Won", value: 90000, note: "Started with a CRM and WhatsApp follow-up setup.", days: null },
  { name: "Kavita Rane", company: "Rane Packaging", contact: "kavita@sample.example", source: "website", stage: "Lost", value: 70000, note: "Chose to wait until next quarter.", days: null },
];

export async function loadSamples(): Promise<number> {
  let made = 0;
  for (let i = 0; i < SAMPLES.length; i++) {
    const x = SAMPLES[i];
    const r = await q<{ id: number }>(
      `insert into leads (name, contact, company, source, ext_id, stage, value, note, follow_up_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       on conflict (source, ext_id) where ext_id <> '' do nothing returning id`,
      [x.name, x.contact, x.company, x.source, `sample-${i}`, x.stage, x.value, `[Sample data] ${x.note}`, x.days === null ? null : new Date(Date.now() + x.days * 86400_000)],
    );
    if (r[0]) { made++; await addEvent(r[0].id, "created", `Sample lead (for demos), source ${SOURCES[x.source]}.`); if (x.stage !== "New") await addEvent(r[0].id, "stage", `Moved to ${x.stage}.`); }
  }
  return made;
}

export async function removeSamples() {
  await q("delete from leads where ext_id like 'sample-%' or name = 'Demo Lead (test)'");
}
