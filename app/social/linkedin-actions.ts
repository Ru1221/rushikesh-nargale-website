"use server";
import { redirect } from "next/navigation";
import { q } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";

const n = (v: FormDataEntryValue | null) => Math.max(0, Math.round(Number(v) || 0));

/** LinkedIn does not give post numbers to this kind of app, so they are typed in from LinkedIn's own analytics. */
export async function addLinkedInStat(fd: FormData) {
  await requireAdmin();
  const day = String(fd.get("day") || "");
  const label = String(fd.get("label") || "").trim().slice(0, 160);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !label) redirect("/social/linkedin?error=Add+a+date+and+a+short+name+for+the+post");
  const url = String(fd.get("url") || "");
  await q("insert into social_manual (network, day, label, url, reach, likes, comments, shares) values ('linkedin',$1,$2,$3,$4,$5,$6,$7)",
    [day, label, /^https:\/\//.test(url) ? url : "", n(fd.get("reach")), n(fd.get("likes")), n(fd.get("comments")), n(fd.get("shares"))]);
  redirect("/social/linkedin?done=Saved");
}

export async function removeLinkedInStat(id: number) {
  await requireAdmin();
  await q("delete from social_manual where id=$1", [id]);
  redirect("/social/linkedin");
}
