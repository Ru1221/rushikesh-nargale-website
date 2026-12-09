import { q } from "../db";

export interface Company {
  name: string; tagline: string; about: string; services: string; audience: string; voice: string; hashtags: string; cta: string; website: string; city: string;
}

export const DEFAULT_COMPANY: Company = {
  name: "RushiTech.AI",
  tagline: "Smart business automation",
  about: "Pune-based AI automation and software integration company led by Rushikesh Nargale. We build AI agents and connected tools that take repetitive work off a team.",
  services: "AI agents for sales, accounts, HR and tenders; business process automation; custom software; CRM and social media automation",
  audience: "Founders, owners and managers of small and mid-size businesses in India",
  voice: "Friendly, clear and honest. Simple words. Short sentences. A few emojis. Never exaggerate and never invent clients or results.",
  hashtags: "#AIAutomation #BusinessAutomation #AIAgents",
  cta: "DM us the word OFFICE or book a free consultation",
  website: "https://rushitech-ai.onrender.com",
  city: "Pune, India",
};

export async function getCompany(): Promise<Company> {
  const r = await q<{ data: Partial<Company> }>("select data from social_company where id=1").catch(() => []);
  return { ...DEFAULT_COMPANY, ...(r[0]?.data || {}) };
}

export async function saveCompany(c: Partial<Company>) {
  const clean: Record<string, string> = {};
  for (const k of Object.keys(DEFAULT_COMPANY)) clean[k] = String((c as any)[k] ?? "").slice(0, 800);
  await q("insert into social_company (id, data) values (1, $1) on conflict (id) do update set data = excluded.data", [JSON.stringify(clean)]);
}

/** One paragraph about the company, put in front of every AI request so the writing sounds like the company. */
export async function companyContext(): Promise<string> {
  const c = await getCompany();
  return [
    `Company: ${c.name} (${c.city}). ${c.tagline}.`,
    `About: ${c.about}`,
    `Services: ${c.services}.`,
    `Audience: ${c.audience}.`,
    `Voice: ${c.voice}`,
    `Usual hashtags: ${c.hashtags}`,
    `Call to action: ${c.cta}. Website: ${c.website}`,
    "Never invent clients, results, reviews, numbers or awards. Call examples and demos what they are.",
  ].join("\n");
}
