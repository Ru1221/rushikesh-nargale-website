/** Dependency-free SVG charts: bars, donut and area. Server rendered. */
const COLORS = ["#0b5cff", "#7a3cff", "#f79009", "#12b76a", "#f04438", "#06aed4"];

export function BarChart({ data, height = 220 }: { data: { label: string; value: number; color?: string }[]; height?: number; color?: string }) {
  const W = 640, H = height, L = 36, B = 30, T = 12;
  const max = Math.max(1, ...data.map((d) => d.value));
  const top = Math.ceil(max / 5) * 5 || 5;
  const bw = (W - L - 10) / Math.max(1, data.length);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Bar chart">
      {[0, 0.5, 1].map((f) => { const y = T + (1 - f) * (H - T - B); return <g key={f}><line x1={L} x2={W - 6} y1={y} y2={y} stroke="#e4e7ec" /><text x={L - 6} y={y + 4} textAnchor="end" fontSize="11" fill="#667085">{Math.round(top * f)}</text></g>; })}
      {data.map((d, i) => {
        const h = (d.value / top) * (H - T - B);
        const x = L + i * bw + bw * 0.18;
        return (
          <g key={i}>
            <rect x={x} y={H - B - h} width={bw * 0.64} height={Math.max(h, 1)} rx="6" fill={d.color || COLORS[i % COLORS.length]}><title>{`${d.label}: ${d.value}`}</title></rect>
            <text x={x + bw * 0.32} y={H - 10} textAnchor="middle" fontSize="11" fill="#667085">{d.label.length > 9 ? d.label.slice(0, 8) + "…" : d.label}</text>
            {d.value > 0 && <text x={x + bw * 0.32} y={H - B - h - 5} textAnchor="middle" fontSize="11" fontWeight="700" fill="#101828">{d.value}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export function DonutChart({ data, center }: { data: { label: string; value: number; color?: string }[]; center?: string }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  const R = 56, C = 2 * Math.PI * R;
  let acc = 0;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 160 160" className="h-40 w-40" role="img" aria-label="Donut chart">
        <circle cx="80" cy="80" r={R} fill="none" stroke="#eaecf0" strokeWidth="22" />
        {total > 0 && data.map((d, i) => {
          const len = (d.value / total) * C;
          const el = <circle key={i} cx="80" cy="80" r={R} fill="none" stroke={d.color || COLORS[i % COLORS.length]} strokeWidth="22" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-acc} transform="rotate(-90 80 80)"><title>{`${d.label}: ${d.value}`}</title></circle>;
          acc += len;
          return el;
        })}
        <text x="80" y="76" textAnchor="middle" fontSize="26" fontWeight="800" fill="#101828">{total}</text>
        <text x="80" y="96" textAnchor="middle" fontSize="11" fill="#667085">{center || "total"}</text>
      </svg>
      <ul className="space-y-1.5 text-sm">
        {data.map((d, i) => (
          <li key={i} className="flex items-center gap-2"><span className="inline-block h-3 w-3 rounded" style={{ background: d.color || COLORS[i % COLORS.length] }} />{d.label}<b className="ml-1">{d.value}</b>{total > 0 && <span className="text-slate-500">({Math.round((d.value / total) * 100)}%)</span>}</li>
        ))}
      </ul>
    </div>
  );
}

export function AreaChart({ points, color = "#7a3cff", height = 200 }: { points: { label: string; value: number }[]; color?: string; height?: number }) {
  const W = 640, H = height, L = 40, B = 28, T = 12, R = 8;
  if (points.length < 2) return <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">The graph needs at least two days of data. It fills in by itself as days pass.</p>;
  const max = Math.max(...points.map((p) => p.value)), min = Math.min(...points.map((p) => p.value));
  const lo = Math.max(0, min - Math.max(1, (max - min) * 0.3)), hi = max + Math.max(1, (max - min) * 0.3);
  const x = (i: number) => L + (i * (W - L - R)) / (points.length - 1);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ");
  const id = `g${color.replace("#", "")}`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Area chart">
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".35" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      {[0, 0.5, 1].map((f) => { const v = lo + (hi - lo) * f; return <g key={f}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke="#e4e7ec" /><text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#667085">{Math.round(v)}</text></g>; })}
      <polygon points={`${x(0)},${H - B} ${line} ${x(points.length - 1)},${H - B}`} fill={`url(#${id})`} />
      <polyline points={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" />
      {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.value)} r="3.5" fill={color}><title>{`${p.label}: ${p.value}`}</title></circle>)}
      {points.map((p, i) => (i % Math.ceil(points.length / 7) === 0 || i === points.length - 1) && <text key={i} x={x(i)} y={H - 8} textAnchor="middle" fontSize="11" fill="#667085">{p.label}</text>)}
    </svg>
  );
}
