import { absUrl } from "./helpers";

/* Structured data (schema.org): the same facts the pages show, in a form search and answer engines read directly. */

const full = (u: string) => (/^https?:/.test(u) ? u : absUrl(u));

function address(line: string) {
  const [locality, region] = line.replace(/\s*\(.*\)\s*$/, "").split(",").map((x) => x.trim());
  return { "@type": "PostalAddress", addressLocality: locality, addressRegion: region, addressCountry: "IN" };
}

export function person(m: Record<string, any>, slug: string) {
  return {
    "@type": "Person",
    "@id": absUrl(`/team#${slug}`),
    name: m.name,
    jobTitle: m.title,
    description: m.short || undefined,
    image: m.photo ? full(m.photo) : undefined,
    url: absUrl(`/team#${slug}`),
    sameAs: [m.linkedin, m.portfolio].filter(Boolean),
    knowsAbout: m.skills?.length ? m.skills : undefined,
    worksFor: { "@id": absUrl("/#business") },
  };
}

export function business(s: Record<string, any>, services: { slug: string; data: any }[], team: { slug: string; data: any }[]) {
  const c = s.contact;
  const places: string[] = c.locations?.length ? c.locations : [];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfessionalService",
        "@id": absUrl("/#business"),
        name: s.general.siteName,
        url: absUrl("/"),
        logo: s.general.logo ? full(s.general.logo) : undefined,
        image: absUrl("/brand/og.jpg?v=1"),
        description: s.footer.text,
        slogan: s.general.tagline,
        email: c.email,
        telephone: c.phone,
        address: places.map(address),
        areaServed: [{ "@type": "City", name: "Pune" }, { "@type": "State", name: "Maharashtra" }, { "@type": "Country", name: "India" }],
        sameAs: [c.linkedin].filter(Boolean),
        employee: team.map((t) => person(t.data, t.slug)),
        hasOfferCatalog: {
          "@type": "OfferCatalog",
          name: "Services",
          itemListElement: services.map((x) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: x.data.title, url: absUrl(`/${x.slug}`) } })),
        },
      },
      { "@type": "WebSite", "@id": absUrl("/#website"), url: absUrl("/"), name: s.general.siteName, inLanguage: "en-IN", publisher: { "@id": absUrl("/#business") } },
    ],
  };
}

export function breadcrumbs(trail: { label: string; href?: string }[]) {
  const all = [{ label: "Home", href: "/" }, ...trail];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: all.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.label, item: t.href ? absUrl(t.href) : undefined })),
  };
}

export function faqPage(items: { q: string; a: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

export function service(slug: string, d: Record<string, any>) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name: d.title,
    serviceType: d.title,
    description: d.short,
    url: absUrl(`/${slug}`),
    provider: { "@id": absUrl("/#business") },
    areaServed: { "@type": "Country", name: "India" },
  };
}

export function article(slug: string, d: Record<string, any>) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: d.title,
    description: d.excerpt,
    datePublished: d.publishedAt || undefined,
    image: d.image && !/\.svg/i.test(d.image) ? full(d.image) : undefined,
    mainEntityOfPage: absUrl(`/blog/${slug}`),
    author: { "@id": absUrl("/#business") },
    publisher: { "@id": absUrl("/#business") },
  };
}

export function project(path: string, d: Record<string, any>) {
  return {
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: d.title,
    description: d.description,
    url: absUrl(path),
    keywords: d.tech?.length ? d.tech.join(", ") : undefined,
    creator: { "@id": absUrl("/#business") },
  };
}
