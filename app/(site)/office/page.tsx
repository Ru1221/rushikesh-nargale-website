import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { Breadcrumbs } from "@/components/ui";
import AiOffice from "@/components/AiOffice";
import JsonLd from "@/components/JsonLd";
import { faqPage } from "@/lib/schema";
import { list, settings } from "@/lib/content";
import { AGENTS } from "@/lib/office";

export const generateMetadata = (): Promise<Metadata> =>
  pageMeta({ path: "/office", title: "Digital AI Office: Meet Our AI Agents", description: "Walk through the RushiTech.AI digital office: AI agents for sales, accounts, HR, support, estimation and more, connected and supervised by people.", image: "/office-ai/office.webp" });

const FAQ = [
  { q: "What is a digital AI office?", a: "A digital AI office is a set of AI agents, one for each kind of routine work, that share information with each other and hand their results to people for review." },
  { q: "Do the AI agents work without people?", a: "No. The agents prepare, check and remind. People review important results and give the final approval." },
  { q: "Can it work with the tools we already use?", a: "In most cases, yes. We build around your software, such as Tally, Zoho, Google Sheets, email or a CRM, and confirm what is possible during discovery." },
  { q: "Do we need all the agents at once?", a: "No. Most companies start with one or two agents for the work that takes the most time, then add more." },
];

const STEPS = [
  ["Understand", "We study how your team works today and pick the tasks that repeat every day."],
  ["Design", "We decide which agent does what, what data it may use and who approves its work."],
  ["Build and connect", "We build the agents and connect them to your tools."],
  ["Test and train", "Your team tries it with real examples before it goes into daily use."],
];

export default async function OfficePage() {
  const [s, services] = await Promise.all([settings(), list("service")]);
  const team = AGENTS.filter((a) => !a.photo);
  return (
    <>
      <section className="bg-gradient-to-br from-navy-950 via-navy-900 to-navy-700 py-10 text-white">
        <div className="container-x">
          <p className="eyebrow-pill mb-4">Interactive demo</p>
          <h1 className="max-w-3xl text-3xl font-extrabold tracking-tight sm:text-5xl">Visit the {s.general.siteName} Digital AI Office</h1>
          <p className="mt-4 max-w-2xl text-lg text-slate-300">An AI agent for every department, connected through shared data, with people in charge. Look around and meet the team.</p>
        </div>
      </section>
      <Breadcrumbs trail={[{ label: "AI Office" }]} />
      <JsonLd data={faqPage(FAQ)} />
      <div className="container-x py-8">
        <AiOffice photo="/office-ai/office.webp?v=1" />

        <section className="mt-14">
          <h2 className="h2">Meet every agent</h2>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {team.map((a) => (
              <article key={a.key} className="card">
                <h3 className="text-lg font-semibold text-navy-900">{a.title}</h3>
                <p className="mt-1 text-sm text-slate-600">{a.summary}</p>
                <ul className="mt-3 list-disc pl-5 text-sm text-slate-700">{a.tasks.map((t) => <li key={t}>{t}</li>)}</ul>
                {a.href && <Link href={a.href} className="mt-3 inline-block text-sm font-semibold text-brand">Related service →</Link>}
              </article>
            ))}
          </div>
        </section>

        <section className="mt-14">
          <h2 className="h2">How we build your AI office</h2>
          <ol className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="card">
                <p className="text-sm font-bold text-brand">Step {i + 1}</p>
                <h3 className="mt-1 font-semibold text-navy-900">{title}</h3>
                <p className="mt-1 text-sm text-slate-600">{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-14 max-w-3xl">
          <h2 className="h2">Questions and answers</h2>
          <dl className="mt-5 space-y-4">
            {FAQ.map((f) => (
              <div key={f.q}>
                <dt className="font-semibold text-navy-900">{f.q}</dt>
                <dd className="mt-1 text-slate-700">{f.a}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="card mt-14 text-center">
          <h2 className="h2">Build your AI office with {s.general.siteName}</h2>
          <p className="mx-auto mt-2 max-w-2xl text-slate-700">{services.length} services across AI automation, accounts, estimation, HR, sales and custom software. {(s.contact.locations || [])[0]}.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href="/book-consultation?topic=ai-office" className="btn btn-primary">Book an Appointment</Link>
            <a href={`tel:${String(s.contact.phone).replace(/[^\d+]/g, "")}`} className="btn btn-outline-dark">Call {s.contact.phone}</a>
            <a href={`mailto:${s.contact.email}`} className="btn btn-outline-dark">Email us</a>
          </div>
          <p className="mt-4 text-xs text-slate-500">This page is an interactive demonstration. The agents shown are illustrations of what can be built; results depend on your processes and systems.</p>
        </section>
      </div>
    </>
  );
}
