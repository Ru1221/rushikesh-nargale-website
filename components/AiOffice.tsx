"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AGENTS, CHAIN, SPOTS, type Agent } from "@/lib/office";

const W = 1600, H = 900; // drawing units of the 16:9 picture
const HUB: [number, number] = [684, 409];
const at = (key: string): [number, number] => [(SPOTS[key][0] / 100) * W, (SPOTS[key][1] / 100) * H];

/** A wire from a to b that arches upwards. */
function wire(a: [number, number], b: [number, number]) {
  const lift = 25 + 0.16 * Math.hypot(a[0] - b[0], a[1] - b[1]);
  return `M${a[0]} ${a[1]} Q${(a[0] + b[0]) / 2} ${Math.min(a[1], b[1]) - lift} ${b[0]} ${b[1]}`;
}

const byKey = Object.fromEntries(AGENTS.map((a) => [a.key, a]));
const WELCOME = "Welcome to RushiTech dot A I. This is our digital AI office. Click any desk to meet the agent who works there.";
const spoken = (a: Agent) =>
  a.key === "reception"
    ? "Welcome to RushiTech dot A I. I am the reception agent. Click any desk to meet our agents, or book an appointment to build an office like this for your company."
    : `${a.title}. ${a.summary} ${a.tasks.join(". ")}.`;

export default function AiOffice({ photo }: { photo: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [sound, setSound] = useState(true);
  const [step, setStep] = useState(0);
  const panel = useRef<HTMLDivElement>(null);
  const agent = open ? byKey[open] : null;

  // the activity line: one agent after another passes its work on
  useEffect(() => {
    const t = window.setInterval(() => setStep((s) => s + 1), 2600);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const say = (text: string) => {
    const voice = window.speechSynthesis;
    if (!voice) return;
    voice.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-IN";
    voice.speak(u);
  };

  const choose = (key: string) => {
    setOpen(key);
    if (sound) say(spoken(byKey[key]));
    window.setTimeout(() => panel.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 60);
  };
  const close = () => { setOpen(null); window.speechSynthesis?.cancel(); };

  const live = AGENTS[step % AGENTS.length];

  return (
    <div className="office-ai">
      <div className="office-tools">
        <p className="office-live" aria-live="off"><i aria-hidden /> <b>{live.tag}</b> is sending <b>{live.sends.toLowerCase()}</b> to <b>{byKey[live.to].tag}</b></p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline" onClick={() => say(WELCOME)}>▶ Play welcome</button>
          <button type="button" className="btn btn-outline" aria-pressed={sound} onClick={() => { setSound(!sound); window.speechSynthesis?.cancel(); }}>{sound ? "🔊 Voice on" : "🔇 Voice off"}</button>
        </div>
      </div>

      <div className="office-scroll">
        <div className="office-stage">
          <img src={photo} alt="3D view of the RushiTech.AI digital office with AI agents at their desks" width={1920} height={1080} fetchPriority="high" />
          <svg viewBox={`0 0 ${W} ${H}`} aria-hidden>
            {AGENTS.map((a, i) => {
              const d = wire(at(a.key), HUB);
              const dim = open && open !== a.key;
              return (
                <g key={a.key} opacity={dim ? 0.22 : 1}>
                  <path d={d} className="office-wire-glow" />
                  <path d={d} className="office-wire" />
                  <circle r="4.5" className="office-packet">
                    <animateMotion dur={`${2.4 + (i % 4) * 0.35}s`} begin={`${-i * 0.3}s`} repeatCount="indefinite" path={d} keyPoints={i % 2 ? "1;0" : "0;1"} keyTimes="0;1" calcMode="linear" />
                  </circle>
                </g>
              );
            })}
            {agent && (
              <g key={`to-${agent.key}`}>
                <path d={wire(at(agent.key), at(agent.to))} className="office-wire send" />
                {[0, 1, 2].map((n) => (
                  <circle key={n} r="6" className="office-packet send"><animateMotion dur="1.8s" begin={`${n * 0.6}s`} repeatCount="indefinite" path={wire(at(agent.key), at(agent.to))} /></circle>
                ))}
              </g>
            )}
            <g transform={`translate(${HUB[0]} ${HUB[1]})`}>
              <circle r="30" className="office-hub-pulse" />
              <circle r="16" className="office-hub" />
              <text y="5" textAnchor="middle">AI</text>
            </g>
          </svg>
          {agent && (
            <p className="office-bubble" style={{ left: `${SPOTS[agent.key][0]}%`, top: `${SPOTS[agent.key][1]}%` }}>
              {agent.key === "reception" ? "Welcome to RushiTech.AI! How can we help you?" : agent.photo ? `Hello, I am ${agent.title.split(",")[0]}.` : `Hi, I am the ${agent.title.replace("AI ", "")}. ${agent.summary}`}
            </p>
          )}
          {AGENTS.map((a) => (
            <button key={a.key} type="button" className={`office-spot ${a.photo ? "has-photo" : ""} ${open === a.key ? "is-open" : ""} ${live.key === a.key ? "is-working" : ""}`}
              style={{ left: `${SPOTS[a.key][0]}%`, top: `${SPOTS[a.key][1]}%` }} onClick={() => choose(a.key)} aria-label={`${a.title}: show details`} aria-pressed={open === a.key}>
              {a.photo && <img src={a.photo} alt="" width={56} height={56} />}
              <span>{a.tag}</span>
              {live.key === a.key && !a.photo && <em aria-hidden><b /><b /><b /></em>}
            </button>
          ))}
        </div>
      </div>
      <p className="office-hint">Click a desk to meet the agent. Start at the reception. On a phone, swipe sideways to look around.</p>

      <div ref={panel} className="office-panel" aria-live="polite">
        {agent ? (
          <>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4">
                {agent.photo && <img src={agent.photo} alt="" className="h-16 w-16 rounded-full object-cover object-top" />}
                <div>
                  <h2 className="text-2xl font-bold">{agent.key === "reception" ? "Welcome to RushiTech.AI" : agent.title}</h2>
                  <p className="mt-1 text-slate-300">{agent.key === "reception" ? `I am the ${agent.title}. ${agent.summary}` : agent.summary}</p>
                </div>
              </div>
              <button type="button" className="btn btn-outline" onClick={close} aria-label="Close details">✕</button>
            </div>
            <ul className="mt-4 grid gap-2 sm:grid-cols-3">
              {agent.tasks.map((t) => <li key={t} className="office-task">{t}</li>)}
            </ul>
            <p className="mt-4 text-sm text-cyan-accent">Sends {agent.sends.toLowerCase()} to {byKey[agent.to].tag}</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link href="/book-consultation?topic=ai-office" className="btn btn-primary">Book an Appointment</Link>
              {agent.href && <Link href={agent.href} className="btn btn-outline">Learn more</Link>}
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold">Want an office like this for your company?</h2>
              <p className="mt-1 text-slate-300">Tell us how your team works. We will suggest which agents can help first.</p>
            </div>
            <Link href="/book-consultation?topic=ai-office" className="btn btn-primary">Book an Appointment</Link>
          </div>
        )}
      </div>

      <section className="office-chain" aria-label="Example: one enquiry through the office">
        <h2 className="h2">One enquiry, start to finish</h2>
        <ol>
          {CHAIN.map((k, i) => (
            <li key={k} className={step % CHAIN.length === i ? "is-now" : ""}>
              <button type="button" onClick={() => choose(k)}>
                <b>{i + 1}. {byKey[k].tag}</b>
                <span>{k === "director" ? "Reviews and approves" : `Passes on the ${byKey[k].sends.toLowerCase()}`}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
