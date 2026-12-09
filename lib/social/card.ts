/** Turns post text into the title and subtitle printed on an automatic picture. */
const clean = (s: string) =>
  s.replace(/#\w+/g, "").replace(/https?:\/\/\S+/g, "").replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").trim();

export function cardParts(text: string): { t: string; s: string } {
  const paras = text.split(/\n+/).map(clean).filter(Boolean);
  const t = (paras[0] || "AI automation for your business").slice(0, 90);
  const s = (paras[1] || "").slice(0, 120);
  return { t, s };
}

export const cardPath = (text: string) => {
  const { t, s } = cardParts(text);
  return `/api/social/card?t=${encodeURIComponent(t)}&s=${encodeURIComponent(s)}`;
};
