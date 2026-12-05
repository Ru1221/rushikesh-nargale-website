"use client";
import Link from "next/link";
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

const DWELL = 0.3;       // part of each scroll step spent standing still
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
 * The home page gallery: one continuous rendered space. Scrolling walks the camera from room to room
 * (pre-rendered frames), and at each room the wall screens open the services.
 */
export default function GalleryWalk({ hero, stops, steps, version, frames }: { hero: WalkHero; stops: Stop[]; steps: number; version: number; frames: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [room, setRoom] = useState(0);
  const [still, setStill] = useState(true);
  const [hot, setHot] = useState<string | null>(null);
  const walking = useRef(0);
  const [size, setSize] = useState({ w: 0, h: 0 }); // the picture rectangle on screen, in px
  const heading = useRef<number | null>(null); // the room being walked to

  const last = stops.length - 1;
  const stopSrc = useCallback((i: number, small = false) => `/gallery/stop-${i}${small ? "-s" : ""}.webp?v=${version}`, [version]);

  useEffect(() => {
    const el = root.current!, cv = canvas.current!, box = view.current!;
    const ctx = cv.getContext("2d")!;
    // reduced motion, data saver or a very slow connection: jump between the room pictures, no walking frames.
    // "3g" does not count: browsers report it for a moment on good lines too while a far server is answering.
    const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!net?.saveData || /2g/.test(net?.effectiveType || "");
    const small = Math.max(box.clientWidth, box.clientHeight * PICTURE) * Math.min(window.devicePixelRatio || 1, 2) <= 1000;
    let eager = false; // walking frames wait until the page has opened or the visitor starts to move
    const cache = new Map<string, HTMLImageElement>();
    const look = { x: 0, y: 0, tx: 0, ty: 0 };
    let raf = 0, dead = false, shown = -1, wanted = 0;
    let painted = ""; // what the canvas currently shows, to avoid repainting the same thing

    const image = (src: string) => {
      let img = cache.get(src);
      if (!img) {
        img = new Image();
        img.decoding = "async";
        img.onload = () => { img!.decode().catch(() => {}).then(() => { painted = ""; kick(); }); };
        img.src = src;
        cache.set(src, img);
      }
      return img;
    };
    const ready = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;
    const frameSrc = (n: number) => (n % steps === 0 ? stopSrc(n / steps, small) : `/gallery/walk-${String(n).padStart(3, "0")}.webp?v=${version}`);

    /** scroll position as a frame number: still for a while at each room, then walking to the next */
    const target = () => {
      const stage = el.querySelector<HTMLElement>(".walk-stage")!;
      const travel = el.offsetHeight - stage.offsetHeight;
      const pos = clamp(-el.getBoundingClientRect().top / Math.max(1, travel)) * last;
      const i = Math.min(Math.floor(pos), last - 1), t = pos - i;
      const u = clamp((t - DWELL / 2) / (1 - DWELL));
      return calm ? Math.round(pos) * steps : (i + u) * steps;
    };

    const preload = (frame: number) => {
      const from = Math.max(0, Math.floor(frame) - 6), to = Math.min(last * steps, Math.floor(frame) + (calm ? 0 : steps + 6));
      if (!frames) {
        // only the room pictures exist: this room first, its neighbours once the page has opened
        const near = Math.round(frame / steps);
        image(stopSrc(near, small));
        if (eager) for (const i of [near - 1, near + 1]) if (i >= 0 && i <= last) image(stopSrc(i, small));
        return;
      }
      if (!eager || calm) { image(frameSrc(Math.round(frame))); return; }
      for (let n = from; n <= to; n++) image(frameSrc(n));
      for (let i = 0; i <= last; i++) if (Math.abs(i * steps - frame) <= steps * 1.5) image(stopSrc(i, small));
    };

    /** the nearest frame that has arrived, so a slow connection never shows an empty room */
    const nearest = (n: number) => {
      for (let k = 0; k <= steps; k++) {
        for (const m of [n - k, n + k]) {
          if (m < 0 || m > last * steps) continue;
          const img = cache.get(frameSrc(m));
          if (img && ready(img)) return img;
        }
      }
      return null;
    };

    const paint = (img: HTMLImageElement, alpha: number) => {
      const W = cv.width, H = cv.height;
      const w = Math.max(W, H * PICTURE), h = w / PICTURE;
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    };

    const place = (frame: number) => {
      // markers sit on the same "cover" rectangle as the picture
      const W = box.clientWidth, H = box.clientHeight;
      const w = Math.max(W, H * PICTURE), h = w / PICTURE;
      const layer = el.querySelector<HTMLElement>(".walk-marks")!;
      layer.style.width = `${w}px`;
      layer.style.height = `${h}px`;
      setSize((old) => (old.w === w && old.h === h ? old : { w, h }));
      const at = Math.abs(frame / steps - Math.round(frame / steps)) < 0.02;
      setStill(at);
      setRoom(Math.round(frame / steps));
    };

    const draw = () => {
      raf = 0;
      if (dead) return;
      // while moving, a smaller canvas keeps every step quick; standing still gets full detail
      const moving = Math.abs(target() / steps - Math.round(target() / steps)) > 0.02;
      const dpr = Math.min(window.devicePixelRatio || 1, moving ? 1 : 2);
      const W = Math.min(Math.round(box.clientWidth * dpr), moving ? 1600 : 2560), H = Math.round((W * box.clientHeight) / Math.max(1, box.clientWidth));
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; painted = ""; }
      wanted = target();
      // glide towards the scroll position so wheel steps feel like walking
      const current = shown < 0 || heading.current !== null ? wanted : shown + (wanted - shown) * 0.28;
      const frame = Math.abs(wanted - current) < 0.04 ? wanted : current;
      preload(frame);
      const a = Math.round(frame); // the frames are close together, so one at a time is both sharpest and quickest
      const exact = cache.get(frameSrc(a));
      const room0 = Math.min(Math.floor(frame / steps), last - 1);
      const from = cache.get(stopSrc(room0, small)), to = cache.get(stopSrc(room0 + 1, small));
      const shownExact = !!(exact && ready(exact));
      const dissolve = !shownExact && !!(from && ready(from) && to && ready(to)) && !frames;
      const img = shownExact ? exact! : dissolve ? null : nearest(a);
      const key = [dissolve ? frame.toFixed(3) : img?.src, cv.width, cv.height].join();
      let complete = false;
      if (key === painted) {
        complete = true;
      } else if (dissolve) {
        // walking frames not published: dissolve from one room picture into the next, stepping forward
        const u = clamp(frame / steps - room0);
        const zoom = (pic: HTMLImageElement, alpha: number, scale: number) => {
          ctx.save();
          ctx.translate(cv.width / 2, cv.height / 2);
          ctx.scale(scale, scale);
          ctx.translate(-cv.width / 2, -cv.height / 2);
          paint(pic, alpha);
          ctx.restore();
        };
        zoom(from!, 1, 1 + 0.22 * u);
        zoom(to!, clamp((u - 0.2) / 0.6), 1.12 - 0.12 * u);
        ctx.globalAlpha = 1;
        complete = true;
      } else if (img) {
        paint(img, 1);
        complete = true;
      }
      if (complete) painted = key;
      shown = complete ? frame : -1;
      place(frame);

      look.x += (look.tx - look.x) * 0.06;
      look.y += (look.ty - look.y) * 0.06;
      box.style.setProperty("--lx", look.x.toFixed(4));
      box.style.setProperty("--ly", look.y.toFixed(4));
      if (complete && (Math.abs(wanted - frame) > 0.001 || Math.abs(look.tx - look.x) > 0.002 || Math.abs(look.ty - look.y) > 0.002)) kick();
    };
    function kick() { if (!raf && !dead) raf = requestAnimationFrame(draw); }

    const onMove = (e: PointerEvent) => {
      if (calm || e.pointerType === "touch") return;
      look.tx = e.clientX / window.innerWidth - 0.5;
      look.ty = e.clientY / window.innerHeight - 0.5;
      kick();
    };
    kick();
    const warm = () => { if (!eager) { eager = true; kick(); } };
    const later = window.setTimeout(warm, 2500);
    window.addEventListener("scroll", warm, { once: true, passive: true });
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    el.addEventListener("pointermove", onMove);
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(later);
      window.removeEventListener("scroll", warm);
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      el.removeEventListener("pointermove", onMove);
    };
  }, [frames, last, steps, stopSrc, version]);

  /** walk to a room at a steady, human pace */
  const walkTo = useCallback((i: number) => {
    const el = root.current!;
    const stage = el.querySelector<HTMLElement>(".walk-stage")!;
    const travel = el.offsetHeight - stage.offsetHeight;
    const start = window.scrollY;
    const end = el.getBoundingClientRect().top + start + (travel * i) / Math.max(1, last);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const time = calm ? 0 : clamp(Math.abs(end - start) / Math.max(1, travel / last), 0.75, 2) * 1300;
    heading.current = i;
    cancelAnimationFrame(walking.current);
    const html = document.documentElement;
    html.style.scrollBehavior = "auto";
    const t0 = performance.now();
    const step = (now: number) => {
      const t = time ? clamp((now - t0) / time) : 1;
      window.scrollTo(0, start + (end - start) * (t * t * (3 - 2 * t)));
      if (t < 1) walking.current = requestAnimationFrame(step);
      else { heading.current = null; html.style.removeProperty("scroll-behavior"); }
    };
    walking.current = requestAnimationFrame(step);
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
      cancelAnimationFrame(walking.current);
      heading.current = null;
      document.documentElement.style.removeProperty("scroll-behavior");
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
    const update = () => {
      el.querySelectorAll<HTMLVideoElement>("video.walk-screen").forEach((v) => {
        if (still && visible && !sparing) { v.muted = true; v.play().catch(() => {}); } else v.pause();
      });
    };
    const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; update(); });
    io.observe(el);
    update();
    return () => io.disconnect();
  }, [room, still, size.w]);

  const here = stops[room];

  return (
    <div ref={root} className="walk" style={{ ["--stops" as string]: stops.length }}>
      <div className="walk-stage">
        <div ref={view} className="walk-view">
          <div className="walk-move">
            {/* the reception shows at once, before any script runs; the canvas takes over from here */}
            <img src={stopSrc(0)} srcSet={`${stopSrc(0, true)} 960w, ${stopSrc(0)} 1920w`} sizes="100vw" alt="" width={1920} height={1080} fetchPriority="high" />
            <canvas ref={canvas} aria-hidden />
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
