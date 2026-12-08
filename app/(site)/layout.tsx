import Header, { type NavLink } from "@/components/Header";
import Footer from "@/components/Footer";
import ChatWidget from "@/components/ChatWidget";
import { list, settings } from "@/lib/content";
import { OFFICE_URL } from "@/lib/office-url";
import JsonLd from "@/components/JsonLd";
import { business } from "@/lib/schema";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [s, nav, services, cats, team] = await Promise.all([settings(), list("nav"), list("service"), list("category"), list("team")]);
  const visible = nav.filter((n) => n.data.visible !== false && !String(n.data.href).startsWith("/blog"));
  const headerItems = visible.filter((n) => n.data.location === "header");
  const catName = (slug: string) => cats.find((c) => c.slug === slug)?.data.name || "";
  const links: NavLink[] = headerItems
    .filter((n) => !n.data.parent)
    .map((n) => {
      const kids = headerItems.filter((k) => k.data.parent === n.slug).map((k) => ({ label: k.data.label, href: k.data.href }));
      if (!kids.length && n.data.href === "/services") {
        const order = (slug: string) => cats.findIndex((c) => c.slug === slug);
        const sorted = [...services].sort((a, b) => order(a.data.category) - order(b.data.category));
        return { label: n.data.label, href: n.data.href, children: sorted.map((x) => ({ label: x.data.title, href: `/${x.slug}`, group: catName(x.data.category) })) };
      }
      return { label: n.data.label, href: n.data.href, children: kids.length ? kids : undefined };
    });
  if (!links.some((l) => l.href === OFFICE_URL)) links.splice(links.findIndex((l) => l.href === "/about") + 1, 0, { label: "AI Office", href: OFFICE_URL });
  const footerLinks = visible.filter((n) => n.data.location === "footer").map((n) => ({ label: n.data.label, href: n.data.href }));

  return (
    <>
      <JsonLd data={business(s, services, team)} />
      <Header name={s.general.siteName} logo={s.general.logo} links={links} />
      <main id="main" className="site-dark">{children}</main>
      <ChatWidget />
      <Footer name={s.general.siteName} tagline={s.general.tagline} text={s.footer.text} links={footerLinks} contact={s.contact} />
    </>
  );
}
