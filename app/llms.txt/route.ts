import { list, settings } from "@/lib/content";
import { absUrl } from "@/lib/helpers";

export const dynamic = "force-dynamic";

/** A plain-text summary of the business for AI assistants (llms.txt), built from the published content. */
export async function GET() {
  const [s, services, projects, team, faqs, posts] = await Promise.all([settings(), list("service"), list("project"), list("team"), list("faq"), list("post")]);
  const link = (title: string, path: string, note?: string) => `- [${title}](${absUrl(path)})${note ? `: ${note}` : ""}`;
  const of = (kind: string) => projects.filter((p) => (p.data.kind || "portfolio") === kind);
  const c = s.contact;
  const text = [
    `# ${s.general.siteName}`,
    `> ${s.footer.text}`,
    "## Contact",
    [`- Email: ${c.email}`, `- Phone: ${c.phone}`, ...(c.locations || []).map((l: string) => `- Location: ${l}`), link("Enquiry form", "/contact"), link("Book a consultation", "/book-consultation")].join("\n"),
    "## Services",
    services.map((x) => link(x.data.title, `/${x.slug}`, x.data.short)).join("\n"),
    "## Projects",
    of("portfolio").map((x) => link(x.data.title, `/portfolio/${x.slug}`, x.data.description)).join("\n"),
    "## Case studies",
    of("case_study").map((x) => link(x.data.title, `/case-studies/${x.slug}`, x.data.description)).join("\n"),
    "## Team",
    team.map((t) => link(t.data.name, `/team#${t.slug}`, t.data.short || t.data.title)).join("\n"),
    "## Frequently asked questions",
    faqs.map((f) => `### ${f.data.q}\n${f.data.a}`).join("\n\n"),
    "## Articles",
    posts.map((x) => link(x.data.title, `/blog/${x.slug}`, x.data.excerpt)).join("\n"),
  ].join("\n\n");
  return new Response(text + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
