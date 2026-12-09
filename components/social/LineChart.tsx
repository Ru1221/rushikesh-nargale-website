/** A small dependency-free line chart. Server rendered SVG with hover titles. */
export interface Series { name: string; color: string; points: { label: string; value: number }[] }

export default function LineChart({ series, height = 240 }: { series: Series[]; height?: number }) {
  const W = 760, H = height, L = 46, R = 14, T = 14, B = 34;
  const n = Math.max(...series.map((s) => s.points.length), 0);
  const max = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.value)));
  const top = Math.ceil(max / 5) * 5 || 5;
  if (n < 2) return <p className="rounded-lg bg-slate-50 p-4 text-sm text-slate-500">Not enough posts yet to draw a graph (at least two are needed).</p>;
  const x = (i: number) => L + (i * (W - L - R)) / (n - 1);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(top * f));
  const labels = series[0].points;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Line graph of post performance">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="#e2e8f0" />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="#64748b">{t}</text>
          </g>
        ))}
        {labels.map((p, i) => (i % Math.ceil(n / 8) === 0 || i === n - 1) && (
          <text key={i} x={x(i)} y={H - 10} textAnchor="middle" fontSize="11" fill="#64748b">{p.label}</text>
        ))}
        {series.map((s) => (
          <g key={s.name}>
            <polyline fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" points={s.points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ")} />
            {s.points.map((p, i) => (
              <circle key={i} cx={x(i)} cy={y(p.value)} r="4" fill={s.color}><title>{`${s.name}: ${p.value} (${p.label})`}</title></circle>
            ))}
          </g>
        ))}
      </svg>
      <div className="mt-2 flex flex-wrap gap-4 text-sm">
        {series.map((s) => <span key={s.name} className="flex items-center gap-2"><span className="inline-block h-2 w-5 rounded" style={{ background: s.color }} />{s.name}</span>)}
      </div>
    </div>
  );
}
