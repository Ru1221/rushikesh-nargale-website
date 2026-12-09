"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";

const GROUPS = [
  ["Publishing", [
    ["/social/compose", "edit", "New post"],
    ["/social/scheduler", "calendar", "Scheduler"],
    ["/social/automation", "spark", "Automation"],
    ["/social/posts", "list", "Post history"],
  ]],
  ["Growth", [
    ["/social/leads", "users", "Leads & CRM"],
    ["/social/analytics", "chart", "Analytics"],
    ["/social/linkedin", "chart", "LinkedIn metrics"],
    ["/social/reels", "film", "Instagram library"],
  ]],
  ["Content planning", [
    ["/social/research", "search", "Research"],
    ["/social/ideas", "spark", "AI ideas"],
  ]],
  ["Settings", [
    ["/social/accounts", "link", "Social accounts"],
    ["/social/company", "building", "Company profile"],
  ]],
] as const;

export default function SocialNav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = GROUPS.flatMap(([, links]) => [...links]).find(([href]) => path === href || path.startsWith(`${href}/`));

  function navLink(href: string, icon: string, label: string) {
    const current = href === "/social" ? path === href : path === href || path.startsWith(`${href}/`);
    return (
      <Link key={href} href={href} className="sp-link" aria-current={current ? "page" : undefined} onClick={() => setOpen(false)}>
        <Icon name={icon} size={18} />{label}
      </Link>
    );
  }

  return (
    <>
      <button type="button" className="sp-mobile-menu" aria-expanded={open} aria-controls="social-navigation" onClick={() => setOpen(!open)}>
        <Icon name="list" size={18} />{active?.[2] ?? "Dashboard"}
      </button>
      <nav id="social-navigation" aria-label="Social media" className={`sp-nav ${open ? "is-open" : ""}`}>
        {navLink("/social", "home", "Dashboard")}
        {GROUPS.map(([title, links]) => (
          <div key={title} className="sp-group">
            <p className="sp-group-name">{title}</p>
            {links.map(([href, icon, label]) => navLink(href, icon, label))}
          </div>
        ))}
      </nav>
    </>
  );
}
