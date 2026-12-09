import Link from "next/link";
import { q } from "@/lib/db";
import { insightsFor } from "@/lib/social/insights";
import type { Account } from "@/lib/social/store";
import LineChart from "./LineChart";

const DAY = 86_400_000;
const IST_OFFSET = 19_800_000;
const dateLabel = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
const dates = (start: number, end: number, days: number) => {
  const width = days === 7 ? 1 : days === 30 ? 5 : 15;
  return Array.from({ length: Math.ceil(days / width) }, (_, i) => {
    const from = start + i * width * DAY;
    return { from, to: Math.min(from + width * DAY, end), label: dateLabel.format(from) };
  });
};

export default async function DashboardEngagement({ accounts, start, end, days }: { accounts: Account[]; start: number; end: number; days: number }) {
  const [manual, meta] = await Promise.all([
    q<{ day: string; engagement: number }>(
      "select to_char(day, 'YYYY-MM-DD') as day, likes + comments + shares as engagement from social_manual where network='linkedin' and day >= $1 and day < $2",
      [new Date(start + IST_OFFSET).toISOString().slice(0, 10), new Date(end + IST_OFFSET).toISOString().slice(0, 10)],
    ),
    Promise.all(accounts.filter((account) => account.provider !== "linkedin" && (!account.expires_at || +new Date(account.expires_at) > Date.now()))
      .map((account) => insightsFor(account.id).catch(() => null))),
  ]);
  const results = [
    ...meta.flatMap((insights) => (insights?.posts ?? []).map((post) => ({ date: +new Date(post.when), count: post.engagement, network: post.network }))),
    ...manual.map((post) => ({ date: +new Date(`${post.day}T00:00:00+05:30`), count: post.engagement, network: "linkedin" })),
  ].filter((post) => post.date >= start && post.date < end);
  const periods = dates(start, end, days);
  const series = [
    { name: "Instagram", key: "instagram", color: "#963ac6" },
    { name: "Facebook", key: "facebook", color: "#2467bb" },
    { name: "LinkedIn", key: "linkedin", color: "#09916a" },
  ].filter(({ key }) => results.some((post) => post.network === key)).map(({ name, key, color }) => ({
    name, color, points: periods.map(({ from, to, label }) => ({
      label, value: results.filter((post) => post.network === key && post.date >= from && post.date < to).reduce((sum, post) => sum + post.count, 0),
    })),
  }));
  return (
    <section className="sp-card sp-dashboard-panel">
      <div className="sp-panel-heading"><h2>Engagement by network</h2><Link href="/social/analytics">View analytics</Link></div>
      {series.length ? <><LineChart series={series} height={185} /><p className="mt-2 text-xs text-slate-500">Available post metrics grouped by original post date. LinkedIn uses your recorded metrics.</p></> : <p className="sp-panel-empty">No post metrics available in this date range.</p>}
    </section>
  );
}
