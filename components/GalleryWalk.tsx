"use client";
import Link from "next/link";
import { OFFICE_URL } from "@/lib/office-url";
import { useCallback, useEffect, useRef, useState } from "react";

export interface Stop {
  key: string;
  name: string;
  /** where the way to the next room is, in percent of the picture */
  door: { x: number; y: number };
  /** services shown on the wall screens */
  spots: { href: string; label: string; x: number; y: number; clip: string; quad: number[][] }[];
  /** services of this room without a screen */
  more: { href: string; label: string }[];
}

export interface WalkHero {
  eyebrow?: string; title: string; subtitle?: string;
  primaryLabel?: string; primaryHref?: string; secondaryLabel?: string; secondaryHref?: string;
}

const FADE = 600;        // ms to change rooms
const PICTURE = 16 / 9;  // shape of the rendered pictures
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** The CSS transform that lays a w x h picture exactly onto four corners (clockwise from top left). */
function ontoCorners(w: number, h: number, [[x0, y0], [x1, y1], [x2, y2], [x3, y3]]: number[][]) {
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / den, k = (dx1 * dy3 - dx3 * dy1) / den;
  const a = x1 - x0 + g * x1, b = x3 - x0 + k * x3, d = y1 - y0 + g * y1, e = y3 - y0 + k * y3;
  return `matrix3d(${a / w},${d / w},0,${g / w},${b / h},${e / h},0,${k / h},0,0,1,0,${x0},${y0},0,1)`;
}

/**
 * The home page gallery: a row of rendered rooms. One scroll moves one room with a short fade and step forward
 * (only the six room pictures, animated by the browser itself), and the wall screens open the services.
 */
export default function GalleryWalk({ hero, stops, version }: { hero: WalkHero; stops: Stop[]; version: number }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const [still, setStill] = useState(true);
  const [hot, setHot] = useState<string | null>(null);
  const walking = useRef(0);
  const [size, setSize] = useState({ w: 0, h: 0 }); // the picture rectangle on screen, in px
  const heading = useRef<number | null>(null); // the room being walked to

  const last = stops.length - 1;
  const stopSrc = useCallback((i: number, small = false) => `/gallery/stop-${i}${small ? "-s" : ""}.webp?v=${version}`, [version]);

  /* which room the scroll position is in, and where its picture lies on the screen */
  useEffect(() => {
    const el = root.current!, box = view.current!;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const stage = el.querySelector<HTMLElement>(".walk-stage")!;
      const travel = el.offsetHeight - stage.offsetHeight;
      setRoom(Math.round(clamp(-el.getBoundingClientRect().top / Math.max(1, travel)) * last));
      // markers sit on the same "cover" rectangle as the picture
      const W = box.clientWidth, H = box.clientHeight;
      const w = Math.max(W, H * PICTURE), h = w / PICTURE;
      const layer = el.querySelector<HTMLElement>(".walk-marks")!;
      layer.style.width = `${w}px`;
      layer.style.height = `${h}px`;
      setSize((old) => (old.w === w && old.h === h ? old : { w, h }));
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(measure); };
    measure();
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
    };
  }, [last]);

  /* screens and markers appear once the new room has arrived */
  useEffect(() => {
    setStill(false);
    const t = window.setTimeout(() => setStill(true), FADE);
    return () => window.clearTimeout(t);
  }, [room]);

  /** go to a room: the page jumps there and the pictures do the moving */
  const walkTo = useCallback((i: number) => {
    const el = root.current!;
    const stage = el.querySelector<HTMLElement>(".walk-stage")!;
    const travel = el.offsetHeight - stage.offsetHeight;
    const end = el.getBoundingClientRect().top + window.scrollY + (travel * i) / Math.max(1, last);
    heading.current = i;
    window.clearTimeout(walking.current);
    window.scrollTo({ top: end, behavior: "instant" });
    walking.current = window.setTimeout(() => { heading.current = null; }, FADE);
  }, [last]);

  /** one scroll, swipe or arrow key walks exactly one room; past the last room the page scrolls as usual */
  useEffect(() => {
    const el = root.current!;
    let quiet = 0;          // a trackpad keeps sending movement after one swipe: wait until it pauses
    let used = false;
    let touch: { x: number; y: number } | null = null;
    let taken = false;      // this swipe already moved us a room

    /** the room to walk to for a move up or down, or null to leave the page alone */
    const next = (down: boolean): number | null => {
      const stage = el.querySelector<HTMLElement>(".walk-stage")!;
      const travel = el.offsetHeight - stage.offsetHeight;
      const into = -el.getBoundingClientRect().top;
      if (travel <= 0 || into < -2) return null;
      const pos = (into / travel) * last;
      if (down) return pos < last - 0.02 ? Math.floor(pos + 0.02) + 1 : null;
      if (into > travel + 2) return into - travel < 140 ? last : null; // coming back up into the gallery
      return pos > 0.02 ? Math.ceil(pos - 0.02) - 1 : null;
    };

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      const to = heading.current ?? next(e.deltaY > 0);
      const busy = heading.current !== null || used;
      if (to === null && !busy) return;
      e.preventDefault();
      window.clearTimeout(quiet);
      quiet = window.setTimeout(() => { used = false; }, 180);
      if (busy || to === null || Math.abs(e.deltaY) < 4) return;
      used = true;
      walkTo(to);
    };
    const onTouchStart = (e: TouchEvent) => { taken = false; touch = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; };
    const onTouchMove = (e: TouchEvent) => {
      if (taken) { if (e.cancelable) e.preventDefault(); return; }
      if (!touch) return;
      const dy = touch.y - e.touches[0].clientY, dx = touch.x - e.touches[0].clientX;
      if (Math.abs(dx) > Math.abs(dy)) return;
      if (heading.current !== null) { e.preventDefault(); return; }
      const to = next(dy > 0);
      if (to === null) return;
      e.preventDefault();
      if (Math.abs(dy) > 28) { taken = true; walkTo(to); }
    };
    const onKey = (e: KeyboardEvent) => {
      const at = e.target as HTMLElement;
      if (e.altKey || e.ctrlKey || e.metaKey || at.closest("input, textarea, select, [contenteditable]")) return;
      const space = e.key === " " && !at.closest("button, a");
      const down = e.key === "ArrowDown" || e.key === "PageDown" || (space && !e.shiftKey);
      const up = e.key === "ArrowUp" || e.key === "PageUp" || (space && e.shiftKey);
      if (!down && !up) return;
      const to = next(down);
      if (to === null && heading.current === null) return;
      e.preventDefault();
      if (heading.current === null && to !== null) walkTo(to);
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(quiet);
      window.clearTimeout(walking.current);
      heading.current = null;
      window.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKey);
    };
  }, [last, walkTo]);

  /* the screens play while the visitor stands in front of them */
  useEffect(() => {
    const el = root.current!;
    const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const sparing = window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!net?.saveData || /2g/.test(net?.effectiveType || "");
    let visible = true;
    let timers: number[] = [];
    const update = () => {
      timers.forEach((t) => window.clearTimeout(t));
      timers = [];
      el.querySelectorAll<HTMLVideoElement>("video.walk-screen").forEach((v, i) => {
        // one screen after another: starting them all in the same instant makes the page stutter
        if (still && visible && !sparing) timers.push(window.setTimeout(() => { v.muted = true; v.play().catch(() => {}); }, 150 + i * 400));
        else v.pause();
      });
    };
    const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; update(); });
    io.observe(el);
    update();
    return () => { io.disconnect(); timers.forEach((t) => window.clearTimeout(t)); };
  }, [room, still, size.w]);

  const here = stops[room];

  return (
    <div ref={root} className="walk" style={{ ["--stops" as string]: stops.length }}>
      <div className="walk-stage">
        <div ref={view} className="walk-view">
          <div className="walk-move">
            {stops.map((r, i) => (
              <img key={r.key} className={`walk-pic ${i === room ? "is-here" : i < room ? "is-passed" : ""}`} src={stopSrc(i)} srcSet={`${stopSrc(i, true)} 960w, ${stopSrc(i)} 1920w`}
                sizes="max(100vw, 178vh)" alt="" width={1920} height={1080} decoding="async" fetchPriority={i === 0 ? "high" : "low"} />
            ))}
            <div className={`walk-marks ${still ? "is-still" : ""}`}>
              {/* the wall screens, working: each demo recording laid exactly over its rendered screen */}
              {size.w > 0 && here.spots.map((s) => (
                <video key={`screen${s.clip}`} className="walk-screen" poster={`/gallery/screens/${s.clip}.webp?v=${version}`} src={`/gallery/screens/${s.clip}.mp4?v=${version}`}
                  muted loop playsInline preload="none" disablePictureInPicture aria-hidden tabIndex={-1} width={1280} height={630}
                  style={{ transform: ontoCorners(1280, 630, s.quad.map(([x, y]) => [(x / 100) * size.w, (y / 100) * size.h])) }} />
              ))}
              {here.spots.map((s) => (
                <Link key={s.href} href={s.href} className={`walk-spot ${hot === s.href ? "is-hot" : ""} ${s.x > 66 ? "to-left" : ""} ${s.x < 30 ? "to-right" : ""} ${s.quad[2][1] < 42 ? "to-below" : ""}`}
                  style={{ left: `${(s.quad[2][0] + s.quad[3][0]) / 2}%`, top: `${(s.quad[2][1] + s.quad[3][1]) / 2}%` }} tabIndex={still ? 0 : -1} /* on the lower edge, so the working screen stays clear */
                  onMouseEnter={() => setHot(s.href)} onMouseLeave={() => setHot(null)} onFocus={() => setHot(s.href)} onBlur={() => setHot(null)}>
                  <span className="walk-dot" aria-hidden />
                  <span className="walk-tip">
                    {hot === s.href && <video src={`/office/clips/${s.clip}.mp4`} poster={`/office/screens/${s.clip}.webp`} autoPlay muted loop playsInline aria-hidden />}
                    <span>{s.label}</span>
                  </span>
                </Link>
              ))}
              {room < last && (
                <button type="button" className="walk-door" style={{ left: `${clamp(here.door.x, 10, 83)}%`, top: `${here.door.y}%` }} tabIndex={still ? 0 : -1} onClick={() => walkTo(room + 1)} aria-label={`Walk to ${stops[room + 1].name}`}>
                  <span className="walk-dot" aria-hidden />
                  <span className="walk-door-label">{stops[room + 1].name} <i aria-hidden>→</i></span>
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="walk-lines" aria-hidden />

        {stops.map((s, i) => (
          <section key={s.key} aria-label={s.name} className={`walk-card ${i === 0 ? "is-hero" : ""} ${i === room && (still || i === 0) ? "is-on" : ""}`} inert={i !== room}>
            {i === 0 ? (
              <>
                {hero.eyebrow && <p className="walk-kicker">{hero.eyebrow}</p>}
                <h1>{hero.title}</h1>
                {hero.subtitle && <p className="walk-text">{hero.subtitle}</p>}
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <button type="button" className="btn btn-primary" onClick={() => walkTo(1)}>Walk in →</button>
                  {hero.primaryLabel && <Link href={hero.primaryHref || "/services"} className="btn btn-outline">{hero.primaryLabel}</Link>}
                  {hero.secondaryLabel && <Link href={hero.secondaryHref || "/contact"} className="walk-link">{hero.secondaryLabel}</Link>}
                </div>
                <a href={OFFICE_URL} className="walk-office">Click here to visit our AI Digital Office →</a>
              </>
            ) : (
              <>
                <p className="walk-kicker">{String(i).padStart(2, "0")} / {String(last).padStart(2, "0")}</p>
                <h2>{s.name}</h2>
                <ul>
                  {[...s.spots, ...s.more].map((x) => (
                    <li key={x.href}>
                      <Link href={x.href} onMouseEnter={() => setHot(x.href)} onMouseLeave={() => setHot(null)} onFocus={() => setHot(x.href)} onBlur={() => setHot(null)}>{x.label}</Link>
                    </li>
                  ))}
                </ul>
                {i === last && <button type="button" className="walk-link mt-3" onClick={() => walkTo(0)}>Back to reception ↑</button>}
              </>
            )}
          </section>
        ))}

        <nav className="walk-map" aria-label="Rooms">
          {stops.map((s, i) => (
            <button key={s.key} type="button" aria-current={room === i ? "true" : undefined} onClick={() => walkTo(i)}>
              <span>{s.name}</span><i aria-hidden />
            </button>
          ))}
        </nav>
      </div>
    </div>
  );
}
