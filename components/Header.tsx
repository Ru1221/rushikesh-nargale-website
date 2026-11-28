"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

export interface NavLink {
  label: string;
  href: string;
  children?: { label: string; href: string; group?: string }[];
}

export function Brand({ name }: { name: string }) {
  const i = name.lastIndexOf(".");
  return i > 0 ? <span>{name.slice(0, i)}<span className="text-cyan-accent">{name.slice(i)}</span></span> : <span>{name}</span>;
}

export default function Header({ name, logo, links }: { name: string; logo?: string; links: NavLink[] }) {
  const [open, setOpen] = useState(false); // mobile menu
  const [sub, setSub] = useState<string | null>(null); // expanded group in the mobile menu
  const [dd, setDd] = useState<string | null>(null); // open dropdown on desktop
  const navRef = useRef<HTMLElement>(null);
  const path = usePathname();
  const home = path === "/";
  const [over, setOver] = useState(true); // still above the home page gallery

  useEffect(() => {
    if (!home) return;
    const check = () => {
      const walk = document.querySelector<HTMLElement>(".walk");
      setOver(!!walk && walk.getBoundingClientRect().bottom > 90);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, [home]);

  useEffect(() => { setOpen(false); setSub(null); }, [path]);
  useEffect(() => {
    if (!open) return;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.removeProperty("overflow"); };
  }, [open]);

  // Mobile menu: Escape or a wider screen closes it.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onResize = () => { if (window.innerWidth >= 1024) setOpen(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  // Desktop dropdown: close on outside click or Escape.
  useEffect(() => {
    if (!dd) return;
    const onDown = (e: MouseEvent) => { if (navRef.current && !navRef.current.contains(e.target as Node)) setDd(null); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setDd(null); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [dd]);

  return (
    <>
    <header className={`sticky top-0 z-[60] border-b text-white transition-colors duration-300 ${home && over ? "border-transparent bg-gradient-to-b from-black/75 to-transparent" : "border-white/10 bg-navy-950/95 backdrop-blur"}`}>
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-navy-900">
        Skip to content
      </a>
      <div className="container-x flex h-[71px] items-center justify-between gap-3 !px-3 sm:!px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2 font-display text-base font-bold tracking-tight">
          {/* the company logo, exactly as supplied; a logo uploaded in the admin replaces it */}
          <img src={logo && logo !== "/logo-mark.svg" ? logo : "/brand/rushitech-logo.jpg"} alt={name} width={1156} height={849} className="h-[52px] w-auto rounded-xl bg-white object-contain lg:h-[60px]" />
        </Link>

        <nav ref={navRef} aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {links.map((l) => {
            const key = l.href + l.label;
            if (!l.children?.length) {
              return <Link key={key} href={l.href} className="whitespace-nowrap rounded px-2 py-1.5 text-[13px] text-slate-200 hover:text-white">{l.label}</Link>;
            }
            const isOpen = dd === key;
            return (
              <div key={key} className="group relative">
                {/* A button, not a link: clicking only opens the list, it does not open the page. */}
                <button
                  type="button" aria-haspopup="true" aria-expanded={isOpen}
                  onClick={() => setDd(isOpen ? null : key)}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-1.5 text-[13px] text-slate-200 hover:text-white"
                >
                  {l.label} <span aria-hidden className={"text-xs transition-transform " + (isOpen ? "rotate-180" : "")}>▾</span>
                </button>
                <div className={"absolute left-0 top-full w-72 rounded-xl border border-white/10 bg-navy-900 p-2 shadow-xl transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 " + (isOpen ? "visible opacity-100" : "invisible opacity-0")}>
                  <div className="max-h-[70vh] overflow-auto">
                    <Link href={l.href} onClick={() => setDd(null)} className="block rounded px-3 py-1.5 text-sm font-semibold text-cyan-accent hover:bg-white/10">All {l.label.toLowerCase()} →</Link>
                    {l.children.map((c, i) => (
                      <div key={c.href}>
                        {c.group && c.group !== l.children![i - 1]?.group && (
                          <p className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-cyan-accent">{c.group}</p>
                        )}
                        <Link href={c.href} onClick={() => setDd(null)} className="block rounded px-3 py-1.5 text-sm text-slate-200 hover:bg-white/10 hover:text-white">{c.label}</Link>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
          <Link href="/book-consultation" className="btn btn-primary ml-2 shrink-0 whitespace-nowrap !px-3 !py-1.5 !text-[13px]"><span className="xl:hidden">Book a Call</span><span className="hidden xl:inline">Book a Consultation</span></Link>
        </nav>

        <div className="flex items-center gap-2 lg:hidden">
          <Link href="/book-consultation" className="btn btn-primary !rounded-full !px-4 !py-2.5 !text-[13px]">Book a Call</Link>
          <button type="button" className="menu-toggle" aria-expanded={open} aria-controls="mobile-nav" aria-label={open ? "Close menu" : "Open menu"} onClick={() => setOpen(!open)}>
            <span aria-hidden /><span aria-hidden /><span aria-hidden />
          </button>
        </div>
      </div>
    </header>

    {/* Outside <header>: a backdrop-filter on the header would otherwise change how this "fixed" panel is positioned. */}
      {open && <button type="button" aria-label="Close menu" tabIndex={-1} onClick={() => setOpen(false)} className="fixed inset-0 z-[59] cursor-default bg-black/65 backdrop-blur-sm lg:hidden" />}
      {open && (
        <nav id="mobile-nav" aria-label="Mobile" className="menu-panel lg:hidden">
          <ul className="menu-list">
            {links.map((l) => {
              const key = l.href + l.label;
              const current = l.href === "/" ? path === "/" : path.startsWith(l.href);
              if (!l.children?.length) {
                return (
                  <li key={key}>
                    <Link href={l.href} onClick={() => setOpen(false)} aria-current={current ? "page" : undefined} className="menu-row">
                      <span>{l.label}</span><span aria-hidden className="menu-arrow">›</span>
                    </Link>
                  </li>
                );
              }
              const expanded = sub === key;
              return (
                <li key={key}>
                  {/* Tapping the group name only expands it; it does not open the page. */}
                  <button type="button" aria-expanded={expanded} onClick={() => setSub(expanded ? null : key)} className="menu-row">
                    <span>{l.label}</span><span aria-hidden className={"menu-arrow " + (expanded ? "rotate-90" : "")}>›</span>
                  </button>
                  {expanded && (
                    <div className="menu-sub">
                      <Link href={l.href} onClick={() => setOpen(false)} className="menu-all">All {l.label.toLowerCase()} →</Link>
                      {l.children.map((c, i) => (
                        <div key={c.href}>
                          {c.group && c.group !== l.children![i - 1]?.group && <p className="menu-group">{c.group}</p>}
                          <Link href={c.href} onClick={() => setOpen(false)} aria-current={path === c.href ? "page" : undefined} className="menu-child">{c.label}</Link>
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="menu-actions">
            <Link href="/book-consultation" onClick={() => setOpen(false)} className="btn btn-primary">Book a Consultation</Link>
            <Link href="/contact" onClick={() => setOpen(false)} className="btn btn-outline">Contact Us</Link>
          </div>
        </nav>
      )}
    </>
  );
}
