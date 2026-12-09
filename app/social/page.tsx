import Link from "next/link";
import { Suspense } from "react";
import { hasDb, q } from "@/lib/db";
import { accounts, type Post } from "@/lib/social/store";
import { dryRun } from "@/lib/social/providers";
import { STAGES, syncInquiries, type Lead } from "@/lib/social/crm";
import { dateIST, timeIST } from "@/lib/time";
import Icon from "@/components/social/Icon";
import DashboardEngagement from "@/components/social/DashboardEngagement";
import LineChart from "@/components/social/LineChart";
import { getAutomation } from "@/lib/social/automation";

export const metadata = { title: "Dashboard" };
export const dynamic = "force-dynamic";

const NETWORKS = [
  ["linkedin", "LinkedIn"],
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
] as const;

const DAY = 86_400_000;
const OFFSET_IST = 19_800_000;
const RANGES = [7, 30, 90];
const INR = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const SHORT_DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

const REAL_LEADS = "ext_id not like 'sample-%' and name <> 'Demo Lead (test)'";
const DUE = "stage not in ('Won', 'Lost') and follow_up_at < (((now() at time zone 'Asia/Kolkata')::date + 1)::timestamp at time zone 'Asia/Kolkata')";

export default async function SocialDashboard({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const status = await searchParams;
  if (!hasDb) return (
    <div className="sp-dashboard">
      <header className="sp-page-heading"><h1>Dashboard</h1></header>
      <p className="sp-card" role="status">Connect the database to load the social dashboard.</p>
    </div>
  );

  const now = Date.now();
  const end = (Math.floor((now + OFFSET_IST) / DAY) + 1) * DAY - OFFSET_IST;
  const days = RANGES.find((range) => String(range) === status.range) ?? 30;
  const start = end - days * DAY;
  const stride = days === 7 ? 1 : days === 30 ? 5 : 15;
  await syncInquiries();
  const [accs, stages, due, posting, upcoming, activity, automation] = await Promise.all([
    accounts(),
    q<{ stage: Lead["stage"]; total: number; value: string }>(`select stage, count(*)::int as total, coalesce(sum(value),0)::text as value from leads where ${REAL_LEADS} group by stage`),
    q<Pick<Lead, "id" | "name" | "company" | "follow_up_at"> & { total: number }>(
      `select id, name, company, follow_up_at, count(*) over()::int as total from leads
       where ${REAL_LEADS} and ${DUE} order by follow_up_at, id limit 4`,
    ),
    q<{ scheduled: number; published: number; issues: number }>(
      `select count(*) filter (where status = 'scheduled')::int as scheduled,
              count(*) filter (where status = 'published')::int as published,
              count(*) filter (where status in ('failed', 'partial'))::int as issues from social_posts`,
    ),
    q<Pick<Post, "id" | "body" | "scheduled_at" | "targets">>(
      "select id, body, scheduled_at, targets from social_posts where status = 'scheduled' and scheduled_at is not null order by scheduled_at, id limit 4",
    ),
    q<{ bucket: number; leads: number; posts: number }>(
      `with events as (
          select created_at as at, 'lead' as kind from leads where ${REAL_LEADS} and created_at >= $1 and created_at < $2
          union all
          select coalesce(scheduled_at, created_at) as at, 'post' as kind from social_posts
          where status in ('published', 'partial') and coalesce(scheduled_at, created_at) >= $1 and coalesce(scheduled_at, created_at) < $2
        )
        select floor(extract(epoch from (at - $1::timestamptz)) / $3)::int as bucket,
               count(*) filter (where kind = 'lead')::int as leads,
               count(*) filter (where kind = 'post')::int as posts
        from events group by 1 order by 1`,
      [new Date(start), new Date(end), stride * DAY / 1000],
    ),
    getAutomation(),
  ]);

  const postCounts = posting[0];
  const openStages = stages.filter(({ stage }) => stage !== "Won" && stage !== "Lost");
  const open = openStages.reduce((sum, { total }) => sum + total, 0);
  const openValue = openStages.reduce((sum, { value }) => sum + Number(value), 0);
  const buckets = Array.from({ length: Math.ceil(days / stride) }, (_, index) => ({
    label: SHORT_DATE.format(start + index * stride * DAY),
    data: activity.find(({ bucket }) => bucket === index),
  }));
  const series = [
    { name: "New leads", color: "#6c43d8", points: buckets.map(({ label, data }) => ({ label, value: data?.leads ?? 0 })) },
    { name: "Posts delivered", color: "#2570bf", points: buckets.map(({ label, data }) => ({ label, value: data?.posts ?? 0 })) },
  ];
  const pipeline = STAGES.map((stage) => ({ stage, total: stages.find((row) => row.stage === stage)?.total ?? 0 }));
  const maxStage = Math.max(1, ...pipeline.map(({ total }) => total));
  const summaries = [
    { title: "Open leads", value: open, icon: "users", tone: "violet", href: "/social/leads" },
    { title: "Follow-ups due", value: due[0]?.total ?? 0, icon: "bell", tone: "amber", href: "#follow-ups" },
    { title: "Scheduled posts", value: postCounts.scheduled, icon: "calendar", tone: "blue", href: "/social/scheduler#upcoming" },
    { title: "Published posts", value: postCounts.published, icon: "check", tone: "green", href: "/social/posts" },
  ];

  return (
    <div className="sp-dashboard">
      <header className="sp-page-heading">
        <div>
          <h1>Dashboard</h1>
          <p className="sp-sub !mb-0">{dateIST(now)} · IST</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/social/automation" className="btn btn-outline-dark"><Icon name="spark" size={17} />Automation</Link>
          <Link href="/social/compose" className="btn btn-primary"><Icon name="edit" size={17} />New post</Link>
        </div>
      </header>

      {dryRun() && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Test mode is active. Publishing is simulated.</p>}
      {status.sent && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Sent to the publisher. Check the result in Post history.</p>}
      {status.scheduled && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Post scheduled.</p>}
      {status.connected && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Account connected.</p>}
      {typeof status.error === "string" && status.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{status.error.replace(/-/g, " ")}</p>}

      <section className="sp-dashboard-stats" aria-label="Publishing and CRM totals">
        {summaries.map(({ title, value, icon, tone, href }) => (
          <Link href={href} key={title} className="sp-card sp-dashboard-stat">
            <span className={`sp-ico ${tone}`}><Icon name={icon} size={19} /></span>
            <span className="sp-dashboard-stat-label">{title}</span>
            <strong>{value.toLocaleString("en-IN")}</strong>
          </Link>
        ))}
      </section>

      {postCounts.issues > 0 && (
        <Link href="/social/posts?status=issues" className="sp-notice">
          <Icon name="bell" size={18} />
          <span>{postCounts.issues} {postCounts.issues === 1 ? "post needs" : "posts need"} a publishing review</span>
          <span aria-hidden="true">→</span>
        </Link>
      )}

      <section className="sp-card sp-dashboard-panel flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Weekly content automation</h2>
          <p className="text-sm text-slate-500">{automation.enabled ? `${automation.count} drafts per week for review` : "Prepare a weekly draft queue for your connected accounts."}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className={`sp-pill ${automation.enabled ? "green" : "amber"}`}>{automation.enabled ? "On" : "Paused"}</span>
          <Link href="/social/automation" className="btn btn-outline-dark !py-1.5">Open automation</Link>
        </div>
      </section>

      <section aria-labelledby="performance-title" className="space-y-3">
        <div className="sp-page-heading">
          <h2 id="performance-title" className="text-lg font-semibold">Performance</h2>
          <nav aria-label="Performance date range" className="flex gap-1 rounded-lg border border-slate-200 bg-white p-1">
            {RANGES.map((range) => (
              <Link key={range} href={`/social?range=${range}`} aria-current={days === range ? "page" : undefined}
                className={`btn !px-3 !py-1.5 text-xs ${days === range ? "btn-primary" : "btn-outline-dark"}`}>{range} days</Link>
            ))}
          </nav>
        </div>
        <div className="sp-dashboard-grid">
          <section className="sp-card sp-dashboard-panel">
            <div className="sp-panel-heading"><h2>Publishing and lead activity</h2></div>
            {activity.length ? <LineChart series={series} height={185} /> : <p className="sp-panel-empty">No publishing or lead activity in this date range.</p>}
          </section>
          <Suspense fallback={<section className="sp-card sp-dashboard-panel"><div className="sp-panel-heading"><h2>Engagement by network</h2></div><p className="sp-panel-empty">Loading available post metrics…</p></section>}>
            <DashboardEngagement accounts={accs} start={start} end={end} days={days} />
          </Suspense>
        </div>
      </section>

      <div className="sp-dashboard-grid">
        <section className="sp-card sp-dashboard-panel" id="follow-ups">
          <div className="sp-panel-heading"><h2>Follow-ups due</h2><Link href="/social/leads">Open CRM <span aria-hidden="true">→</span></Link></div>
          {due.length ? (
            <ul className="sp-dashboard-list">
              {due.map((lead) => (
                <li key={lead.id}>
                  <Link className="sp-row-title" href={`/social/leads/${lead.id}`}>{lead.name || "Unnamed lead"}{lead.company && <small>{lead.company}</small>}</Link>
                  {lead.follow_up_at && <time dateTime={new Date(lead.follow_up_at).toISOString()} className={`sp-pill ${+new Date(lead.follow_up_at) < now ? "red" : "amber"}`}>{timeIST(lead.follow_up_at)}</time>}
                </li>
              ))}
            </ul>
          ) : <p className="sp-panel-empty">No open lead follow-ups due today.</p>}
        </section>

        <section className="sp-card sp-dashboard-panel">
          <div className="sp-panel-heading"><h2>Scheduled queue</h2><Link href="/social/scheduler#upcoming">Open scheduler <span aria-hidden="true">→</span></Link></div>
          {upcoming.length ? (
            <ul className="sp-dashboard-list">
              {upcoming.map((post) => (
                <li key={post.id}>
                  <span className="sp-row-title">
                    <span className="line-clamp-1">{post.body.trim() || "Media post"}</span>
                    <small>{NETWORKS.filter(([network]) => accs.some((account) => account.provider === network && post.targets.includes(account.id))).map(([, title]) => title).join(" · ") || "No connected destinations"}</small>
                  </span>
                  {post.scheduled_at && <time dateTime={new Date(post.scheduled_at).toISOString()} className={`sp-pill ${+new Date(post.scheduled_at) < now ? "amber" : ""}`}>{timeIST(post.scheduled_at)}</time>}
                </li>
              ))}
            </ul>
          ) : <p className="sp-panel-empty">No posts scheduled.</p>}
        </section>

        <section className="sp-card sp-dashboard-panel">
          <div className="sp-panel-heading"><h2>Lead pipeline</h2><Link href="/social/leads">View leads <span aria-hidden="true">→</span></Link></div>
          <p className="mb-3 text-sm text-slate-500">Open deal value <strong className="ml-1 text-slate-800">{INR.format(openValue)}</strong></p>
          <ul className="sp-pipeline">
            {pipeline.map(({ stage, total }) => (
              <li key={stage}>
                <span>{stage}</span>
                <div className="sp-bar" aria-hidden="true"><i style={{ width: `${total / maxStage * 100}%` }} /></div>
                <strong>{total.toLocaleString("en-IN")}</strong>
              </li>
            ))}
          </ul>
        </section>

        <section className="sp-card sp-dashboard-panel">
          <div className="sp-panel-heading"><h2>Social accounts</h2><Link href="/social/accounts">Manage <span aria-hidden="true">→</span></Link></div>
          <ul className="sp-dashboard-list">
            {NETWORKS.map(([network, title]) => {
              const connections = accs.filter((account) => account.provider === network);
              const active = connections.filter((account) => !account.expires_at || +new Date(account.expires_at) > now);
              return (
                <li key={network}>
                  <span className="sp-row-title">{title}{connections.length > 0 && <small>{connections.map((account) => account.name).join(", ")}</small>}</span>
                  {active.length > 0
                    ? <span className={`sp-pill ${active.length === connections.length ? "green" : "amber"}`}>{active.length === connections.length ? "Connected" : `${active.length} of ${connections.length} connected`}</span>
                    : <span className={`sp-pill ${connections.length ? "amber" : ""}`}>{connections.length ? "Reconnect" : "Not connected"}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
