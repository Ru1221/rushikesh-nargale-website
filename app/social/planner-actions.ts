"use server";
import { redirect } from "next/navigation";
import { q } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { accounts } from "@/lib/social/store";
import { saveCompany, DEFAULT_COMPANY } from "@/lib/social/company";
import { researchTopic, rivalStats, type Rival } from "@/lib/social/research";
import { cardPath } from "@/lib/social/card";
import { absUrl } from "@/lib/helpers";
import { DEFAULT_FOCUS, draftRows, DRAFT_COLUMNS, DRAFT_RECORDSET, DRAFT_ROWS, writeDraftPlan } from "@/lib/social/draft-plan";

export async function saveCompanyAction(fd: FormData) {
  await requireAdmin();
  const c: Record<string, string> = {};
  for (const k of Object.keys(DEFAULT_COMPANY)) c[k] = String(fd.get(k) || "");
  await saveCompany(c);
  redirect("/social/company?done=Saved");
}

export async function runResearch(topic: string) {
  await requireAdmin();
  return researchTopic(topic);
}

export async function checkRival(handle: string): Promise<Rival> {
  await requireAdmin();
  return rivalStats(handle.replace(/^@/, ""));
}

export async function addCompetitor(fd: FormData) {
  await requireAdmin();
  const h = String(fd.get("handle") || "").replace(/^@/, "").replace(/[^\w.]/g, "").slice(0, 40);
  if (h) await q("insert into social_competitors (handle) values ($1) on conflict do nothing", [h]);
  redirect("/social/research");
}

export async function removeCompetitor(id: number) {
  await requireAdmin();
  await q("delete from social_competitors where id=$1", [id]);
  redirect("/social/research");
}

/** Builds drafts for the next seven days from the scheduler. */
export async function planWeek(fd: FormData) {
  await requireAdmin();
  const focus = String(fd.get("focus") || "").trim().slice(0, 200) || DEFAULT_FOCUS;
  const hours = String(fd.get("hours") || "").split(",").filter(Boolean).map(Number).filter((n) => Number.isInteger(n) && n >= 0 && n < 24);
  const accs = (await accounts()).filter((account) => !account.expires_at || new Date(account.expires_at).getTime() > Date.now());
  if (!accs.length) redirect("/social/scheduler?error=Connect+an+active+account+first");
  const { bodies } = await writeDraftPlan(focus, 7);
  const indiaNow = Date.now() + 19_800_000;
  const days = bodies.map((_, i) => new Date(indiaNow + (i + 1) * 86_400_000).toISOString().slice(0, 10));
  const rows = draftRows(bodies, days, hours.length ? hours : [10, 13, 19]);
  await q(
    `insert into social_posts (${DRAFT_COLUMNS}) select ${DRAFT_ROWS} from ${DRAFT_RECORDSET}`,
    [JSON.stringify(rows), JSON.stringify(accs.map((account) => account.id))],
  );
  redirect("/social/scheduler?done=7+drafts+are+ready+for+review");
}

export async function approvePost(id: number) {
  await requireAdmin();
  const updated = await q("update social_posts set status='scheduled' where id=$1 and status='draft' and scheduled_at > now() returning id", [id]);
  if (!updated.length) redirect("/social/scheduler?error=Choose+a+future+publishing+time+for+this+draft");
  redirect("/social/scheduler?done=Draft+approved+and+scheduled");
}

export async function approveAll() {
  await requireAdmin();
  const updated = await q("update social_posts set status='scheduled' where status='draft' and scheduled_at > now() returning id");
  redirect(`/social/scheduler?done=${encodeURIComponent(`${updated.length} drafts approved and scheduled`)}`);
}

export async function editDraft(id: number, fd: FormData) {
  await requireAdmin();
  const body = String(fd.get("body") || "").trim().slice(0, 3000);
  const when = String(fd.get("when") || "");
  const t = when ? new Date(`${when}:00+05:30`) : null;
  if (!body) redirect("/social/scheduler?error=Write+the+draft+text");
  if (t && (Number.isNaN(t.getTime()) || t.getTime() <= Date.now())) redirect("/social/scheduler?error=Choose+a+future+publishing+time");
  await q(
    `update social_posts set body=$2, scheduled_at=coalesce($3, scheduled_at),
       media_url=case when media_url like '%/api/social/card?%' then $4 else media_url end
     where id=$1 and status='draft'`,
    [id, body, t, absUrl(cardPath(body))],
  );
  redirect("/social/scheduler?done=Draft+saved");
}
