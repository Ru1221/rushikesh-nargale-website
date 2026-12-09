import { hasDb, q } from "../db";
import { accounts } from "./store";
import { DEFAULT_FOCUS, draftRows, DRAFT_COLUMNS, DRAFT_RECORDSET, DRAFT_ROWS, writeDraftPlan } from "./draft-plan";

export const CADENCES = [3, 5, 7] as const;
type Automation = { enabled: boolean; focus: string; count: number; hour: number; targets: number[] };
const DEFAULT: Automation = { enabled: false, focus: DEFAULT_FOCUS, count: 3, hour: 10, targets: [] };
const KEY = "social_automation";
const DAY = 86_400_000;
const OFFSET_IST = 19_800_000;

export async function getAutomation(): Promise<Automation> {
  const stored = await q<{ value: Automation }>("select value from settings where key=$1", [KEY]);
  return { ...DEFAULT, ...stored[0]?.value };
}

export async function saveAutomation(settings: Automation) {
  await q("insert into settings (key, value) values ($1, $2) on conflict (key) do update set value=excluded.value", [KEY, JSON.stringify(settings)]);
}

export function nextPlanWeek(now = Date.now()) {
  const today = new Date(now + OFFSET_IST);
  const untilMonday = ((8 - today.getUTCDay()) % 7) || 7;
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + untilMonday));
}

export const automationRuns = () => q<{ week: string; created_at: string; draft_count: number; source: string }>(
  "select to_char(week_of, 'YYYY-MM-DD') as week, created_at, draft_count, source from social_automation_runs order by week_of desc limit 6",
);

let running = false;

export async function runWeeklyAutomation(manual = false) {
  if (!hasDb || running) return "busy";
  running = true;
  try {
    const [config, connected] = await Promise.all([getAutomation(), accounts()]);
    if (!manual && !config.enabled) return "paused";
    const now = Date.now();
    const week = nextPlanWeek(now);
    const weekOf = week.toISOString().slice(0, 10);
    const existing = await q("select 1 from social_automation_runs where week_of=$1", [weekOf]);
    if (existing.length) return "already-prepared";

    const targets = connected.filter((account) =>
      config.targets.includes(account.id) && (!account.expires_at || new Date(account.expires_at).getTime() > now),
    ).map((account) => account.id);
    if (!targets.length) return "choose-active-accounts";

    const { bodies, source } = await writeDraftPlan(config.focus, config.count);
    const days = bodies.map((_, i) => new Date(week.getTime() + Math.round(i * 6 / (bodies.length - 1)) * DAY).toISOString().slice(0, 10));
    const rows = draftRows(bodies, days, [config.hour]);
    const created = await q(
      `with claimed as (
         insert into social_automation_runs (week_of, draft_count, source)
         select $3::date, $4::int, $5::text
         where $6::boolean or exists (select 1 from settings where key=$7 and value=$8::jsonb)
         on conflict do nothing returning week_of
       )
       insert into social_posts (${DRAFT_COLUMNS})
       select ${DRAFT_ROWS} from ${DRAFT_RECORDSET} cross join claimed returning id`,
      [JSON.stringify(rows), JSON.stringify(targets), weekOf, rows.length, source, manual, KEY, JSON.stringify(config)],
    );
    if (created.length) return "prepared";
    return (await q("select 1 from social_automation_runs where week_of=$1", [weekOf])).length ? "already-prepared" : "settings-changed";
  } finally {
    running = false;
  }
}
