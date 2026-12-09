"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

const GROUPS: [string, [string, string, string][]][] = [
  ["Main", [["/social", "home", "Overview"], ["/social/leads", "users", "Leads and CRM"], ["/social/analytics", "chart", "Analytics"], ["/social/linkedin", "chart", "LinkedIn performance"]]],
  ["Content", [["/social/compose", "edit", "New post"], ["/social/reels", "film", "Reels and posts"], ["/social/scheduler", "calendar", "Scheduler"], ["/social/research", "search", "Research"], ["/social/ideas", "spark", "AI ideas"], ["/social/posts", "film", "Post history"]]],
  ["Setup", [["/social/company", "building", "My company"], ["/social/accounts", "link", "Accounts"]]],
];

/** Menu of the separate Social panel. */
export default function SocialNav() {
  const path = usePathname();
  return (
    <>
      {GROUPS.map(([title, links]) => (
        <div key={title} className="sp-group">
          <p className="sp-group-name">{title}</p>
          {links.map(([href, icon, label]) => (
            <Link key={href} href={href} className="sp-link" aria-current={(href === "/social" ? path === href : path === href || path.startsWith(`${href}/`)) ? "page" : undefined}>
              <Icon name={icon} />{label}
            </Link>
          ))}
        </div>
      ))}
    </>
  );
}
