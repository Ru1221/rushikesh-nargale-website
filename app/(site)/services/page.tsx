import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { list } from "@/lib/content";
import { Breadcrumbs, PageHero, ServiceCard } from "@/components/ui";

export const generateMetadata = (): Promise<Metadata> => pageMeta({ path: "/services", title: "AI Automation & Software Development Services", description: "AI chatbots, voice agents, workflow automation, Tally and Zoho integration, estimation tools and custom software from RushiTech.AI in Pune, Maharashtra." });

export default async function Services() {
  const [svcs, cats] = await Promise.all([list("service"), list("category")]);
  return (
    <>
      <PageHero eyebrow="Services" title="All services" subtitle="Practical AI, automation and software solutions for your business." image="/img/hero-services.svg" />
      <Breadcrumbs trail={[{ label: "Services" }]} />
      <div className="container-x space-y-12 py-12">
        {cats.map((c) => {
          const items = svcs.filter((s) => s.data.category === c.slug);
          if (!items.length) return null;
          return (
            <section key={c.slug} aria-labelledby={`c-${c.slug}`}>
              <h2 id={`c-${c.slug}`} className="h2 mb-5">{c.data.name}</h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((s) => <ServiceCard key={s.slug} href={`/${s.slug}`} title={s.data.title} text={s.data.short} image={s.data.hero} />)}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
