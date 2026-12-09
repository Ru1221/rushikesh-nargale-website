"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const GROUPS: [string, [string, string][]][] = [
  ["Overview", [["/admin", "Dashboard"], ["/admin/inquiries", "Inquiries"]]],
  ["Content", [["/admin/pages", "Pages"], ["/admin/services", "Services"], ["/admin/categories", "Categories"], ["/admin/industries", "Industries"],
    ["/admin/portfolio", "Portfolio"], ["/admin/case-studies", "Case studies"], ["/admin/faq", "FAQs"], ["/admin/team", "Team"], ["/admin/blocks", "Reusable blocks"]]],
  ["Media", [["/admin/media", "Images"], ["/admin/media/videos", "Videos"]]],
  ["Marketing", [["/social", "Social panel ↗"], ["/admin/social", "Social Hub (classic)"]]],
  ["Website", [["/admin/navigation", "Navigation"], ["/admin/settings", "Settings"]]],
];

/** The admin menu, with the current section marked and a count of new enquiries. */
export default function AdminNav({ fresh }: { fresh: number }) {
  const path = usePathname();
  const isHere = (href: string) => {
    if (href === "/admin") return path === href;
    if (href === "/admin/media") return path === href;
    return path === href || path.startsWith(`${href}/`);
  };
  return (
    <>
      {GROUPS.map(([name, links]) => (
        <div key={name} className="admin-group">
          <p className="admin-group-name">{name}</p>
          {links.map(([href, label]) => (
            <Link key={href} href={href} className="admin-link" aria-current={isHere(href) ? "page" : undefined}>
              {label}
              {href === "/admin/inquiries" && fresh > 0 && <span className="admin-count">{fresh}</span>}
            </Link>
          ))}
        </div>
      ))}
    </>
  );
}
