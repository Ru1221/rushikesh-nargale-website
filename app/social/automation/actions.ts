"use server";

import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { accounts } from "@/lib/social/store";
import { CADENCES, runWeeklyAutomation, saveAutomation } from "@/lib/social/automation";
import { DEFAULT_FOCUS } from "@/lib/social/draft-plan";

export async function saveWeeklyPlan(data: FormData) {
  await requireAdmin();
  const valid = new Set((await accounts()).filter(({ expires_at }) => !expires_at || new Date(expires_at).getTime() > Date.now()).map(({ id }) => id));
  const targets = [...new Set(data.getAll("target").map(Number).filter((id) => valid.has(id)))];
  const enabled = data.get("enabled") === "on";
  if (enabled && !targets.length) redirect("/social/automation?message=choose-active-accounts");
  const count = CADENCES.find((option) => option === Number(data.get("count"))) ?? 3;
  const enteredHour = Number(data.get("hour"));
  const hour = Number.isInteger(enteredHour) && enteredHour >= 0 && enteredHour < 24 ? enteredHour : 10;
  const focus = String(data.get("focus") ?? "").trim().slice(0, 200) || DEFAULT_FOCUS;
  await saveAutomation({ enabled, focus, count, hour, targets });
  redirect("/social/automation?message=saved");
}

export async function prepareWeekNow() {
  await requireAdmin();
  const result = await runWeeklyAutomation(true).catch(() => "retry");
  redirect(`/social/automation?message=${result}`);
}
