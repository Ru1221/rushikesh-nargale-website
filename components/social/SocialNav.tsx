"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS: [string, string, string][] = [
  ["/social", "📊", "Overview"],
  ["/social/compose", "✍️", "New post"],
  ["/social/reels", "🎬", "Reels and posts"],
  ["/social/leads", "👥", "Leads and CRM"],
  ["/social/analytics", "📈", "Analytics"],
  ["/social/ideas", "✨", "AI ideas"],
  ["/social/posts", "🗓️", "Calendar"],
  ["/social/accounts", "🔗", "Accounts"],
];

/** Menu of the separate Social panel. */
export default function SocialNav() {
  const path = usePathname();
  return (
    <>
      {LINKS.map(([href, ico, label]) => (
        <Link key={href} href={href} className="sp-link" aria-current={(href === "/social" ? path === href : path === href || path.startsWith(`${href}/`)) ? "page" : undefined}>
          <span className="ico">{ico}</span>{label}
        </Link>
      ))}
    </>
  );
}
