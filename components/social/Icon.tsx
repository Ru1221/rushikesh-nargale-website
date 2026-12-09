/** Small line icons (24px grid, drawn with currentColor) so the panel looks the same everywhere. */
const P: Record<string, string> = {
  list: "M4 6h16M4 12h16M4 18h16",
  home: "M3 11.5 12 4l9 7.5M5.5 10v9.5h13V10",
  edit: "M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Zm9-13 3 3",
  film: "M4 5h16v14H4zM4 9h16M4 15h16M8 5v14M16 5v14",
  users: "M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19M10 11a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Zm9 8v-1.5a3.5 3.5 0 0 0-2.5-3.4M15.5 4.8a3.2 3.2 0 0 1 0 6.1",
  chart: "M4 20V10m6 10V4m6 16v-7m4 7H3",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Zm7 12 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z",
  calendar: "M4 6.5h16V20H4zM4 10.5h16M8 3.5v4m8-4v4",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-2.2.9.7-1.6 2.8-1.1-.4a7 7 0 0 1-1.6.9l-.2 1.2H11l-.2-1.2a7 7 0 0 1-1.6-.9l-1.1.4-1.6-2.8.9-.7a7 7 0 0 1 0-1.8l-.9-.7 1.6-2.8 1.1.4a7 7 0 0 1 1.6-.9L11 5.8h3.2l.2 1.2a7 7 0 0 1 1.6.9l1.1-.4 1.6 2.8-.9.7a7 7 0 0 1 0 1.8Z",
  out: "M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l1.5 2H4.5L6 16Zm4 4a2 2 0 0 0 4 0",
  money: "M12 4v16m4-12.5c-.8-1-2-1.5-4-1.5-2.2 0-3.8 1-3.8 2.7 0 4 7.8 1.8 7.8 5.8 0 1.7-1.7 2.8-4 2.8-2 0-3.4-.6-4.2-1.8",
  check: "m5 12.5 4.5 4.5L19 7.5",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Zm5-2 4.5 4.5",
  building: "M5 21V4h9v17M14 9h5v12M8 8h3M8 12h3M8 16h3M3 21h18",
  eye: "M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
};

export default function Icon({ name, size = 20 }: { name: keyof typeof P | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="sp-svg">
      <path d={P[name] || P.spark} />
    </svg>
  );
}
