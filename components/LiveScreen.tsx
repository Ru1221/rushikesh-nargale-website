"use client";
import { useEffect, useRef } from "react";
import type { Live } from "@/lib/visuals";

/** The recording plays while it is on screen, and the desk leans towards the cursor. */
export default function LiveScreen({ live, alt, className = "", flat = false }: { live: Live; alt: string; className?: string; flat?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const el = box.current!, v = video.current!;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { v.controls = true; return; }
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) v.play().catch(() => {}); else v.pause(); }, { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const move = (e: React.PointerEvent) => {
    if (e.pointerType === "touch") return;
    const el = box.current!, r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty("--ry", `${((x - 0.5) * 9).toFixed(2)}deg`);
    el.style.setProperty("--rx", `${((0.5 - y) * 7).toFixed(2)}deg`);
    el.style.setProperty("--sc", "1.09");
    el.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
    el.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
  };
  const leave = () => ["--rx", "--ry", "--sc", "--gx", "--gy"].forEach((p) => box.current!.style.removeProperty(p));

  const { x, y, w, h } = live.rect;
  return (
    <div ref={box} className={`live ${flat ? "live-flat" : ""} ${className}`} onPointerMove={move} onPointerLeave={leave} role="img" aria-label={alt || "Screen recording of a demo with sample data"}>
      <div className="live-tilt">
        <div className="live-drift">
          {!flat && <img src={live.scene} alt="" loading="lazy" />}
          <video ref={video} src={live.clip} poster={live.poster} muted loop playsInline preload="none" style={flat ? undefined : { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${h}%` }} />
        </div>
      </div>
      <span className="live-tag">{flat ? "Demo" : "Demo · sample data"}</span>
    </div>
  );
}
