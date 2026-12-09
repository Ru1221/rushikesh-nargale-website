"use server";
import { redirect } from "next/navigation";
import { q } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { STAGES, SOURCES, addEvent, followUpText, loadSamples, oneLead, pullInstagramComments, removeSamples, syncInquiries, upsertLead } from "@/lib/social/crm";

export async function addLead(fd: FormData) {
  await requireAdmin();
  const name = String(fd.get("name") || "").trim();
  if (!name) redirect("/social/leads?error=Write+a+name");
  const source = String(fd.get("source") || "manual");
  await upsertLead({
    name, contact: String(fd.get("contact") || ""), company: String(fd.get("company") || ""),
    source: source in SOURCES ? source : "manual", note: String(fd.get("note") || ""), value: Math.max(0, Number(fd.get("value")) || 0),
    ext_id: `manual-${Date.now()}`,
  });
  redirect("/social/leads?done=Lead+added");
}

export async function moveLead(id: number, stage: string, fd?: FormData) {
  await requireAdmin();
  if (!(STAGES as readonly string[]).includes(stage)) return;
  await q("update leads set stage=$2, updated_at=now() where id=$1", [id, stage]);
  await addEvent(id, "stage", `Moved to ${stage}.`);
  const back = String(fd?.get("back") || "/social/leads");
  redirect(/^\/social\/leads(\/\d+)?$/.test(back) ? back : "/social/leads");
}

export async function saveLead(id: number, fd: FormData) {
  await requireAdmin();
  const when = String(fd.get("follow_up") || "");
  const t = when ? new Date(`${when}:00+05:30`) : null;
  await q(
    "update leads set name=$2, contact=$3, company=$4, value=$5, note=$6, follow_up_at=$7, updated_at=now() where id=$1",
    [id, String(fd.get("name") || "").slice(0, 120), String(fd.get("contact") || "").slice(0, 160), String(fd.get("company") || "").slice(0, 120),
      Math.max(0, Number(fd.get("value")) || 0), String(fd.get("note") || "").slice(0, 2000), t && !Number.isNaN(t.getTime()) ? t : null],
  );
  await addEvent(id, "edit", "Details updated.");
  redirect(`/social/leads/${id}?done=Saved`);
}

export async function logActivity(id: number, fd: FormData) {
  await requireAdmin();
  const body = String(fd.get("body") || "").trim();
  const kind = String(fd.get("kind") || "note");
  if (body) await addEvent(id, ["note", "call", "message", "meeting"].includes(kind) ? kind : "note", body);
  redirect(`/social/leads/${id}`);
}

export async function doneFollowUp(id: number) {
  await requireAdmin();
  await q("update leads set follow_up_at=null, updated_at=now() where id=$1", [id]);
  await addEvent(id, "followup", "Follow-up done.");
  redirect("/social/leads");
}

export async function removeLead(id: number) {
  await requireAdmin();
  await q("delete from leads where id=$1", [id]);
  redirect("/social/leads?done=Lead+removed");
}

export async function pullLeads(fd: FormData) {
  await requireAdmin();
  const made = await syncInquiries();
  const ig = await pullInstagramComments(String(fd.get("keyword") || ""));
  const msg = ig.error ? `${made} new from the website. Instagram: ${ig.error}` : `${made} new from the website, ${ig.made} new from Instagram comments (${ig.checked} comments checked)`;
  redirect(`/social/leads?${ig.error ? "error" : "done"}=${encodeURIComponent(msg)}`);
}

export async function suggestFollowUp(id: number, channel: string, language: string): Promise<string> {
  await requireAdmin();
  const l = await oneLead(id);
  return l ? followUpText(l, channel, language) : "";
}

export async function addSamples() {
  await requireAdmin();
  const n = await loadSamples();
  redirect(`/social/leads?done=${encodeURIComponent(n ? `${n} sample leads added. They are marked Sample.` : "Sample leads are already there.")}`);
}

export async function clearSamples() {
  await requireAdmin();
  await removeSamples();
  redirect("/social/leads?done=Sample+leads+removed");
}
