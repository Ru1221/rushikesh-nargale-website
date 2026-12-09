"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS: [string, string][] = [
  ["/social", "Overview"],
  ["/social/compose", "New post"],
  ["/social/ideas", "AI ideas"],
  ["/social/analytics", "Analytics"],
  ["/social/posts", "Calendar and posts"],
  ["/social/accounts", "Accounts"],
];

/** Menu of the separate Social panel. */
export default function SocialNav() {
  const path = usePathname();
  return (
    <div className="admin-group">
      <p className="admin-group-name">Social media</p>
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} className="admin-link" aria-current={(href === "/social" ? path === href : path === href || path.startsWith(`${href}/`)) ? "page" : undefined}>
          {label}
        </Link>
      ))}
    </div>
  );
}
