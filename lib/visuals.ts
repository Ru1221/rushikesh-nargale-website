import layouts from "./office-spots.json";

/**
 * Built-in illustrations that are shown as a live screen instead: the demo recording of that topic playing on
 * a rendered desk. A real photo uploaded for the same name (see PHOTOS.md) has another address, so it wins.
 */
const CLIP: Record<string, string> = {
  "ai-chatbots": "01", "ai-voice-agents": "02", "ai-agents": "03", "document-ai": "04", "ai-estimation": "05", "ai-tender-agent": "06",
  "accounts-automation": "07", "accounting-tally-services": "08", "tally-integration": "09", "zoho-automation": "10", "hr-automation": "11",
  "sales-automation": "12", "appointment-automation": "13", "mis-reports": "14", "workflow-automation": "15", "business-automation": "16",
  "ai-automation": "17", "software-integration": "18", "custom-software": "19", "custom-apps": "20", "website-development": "21",
  "slide-automate": "16", "slide-chatbot": "01", "slide-voice": "02", "slide-agents": "03", "slide-estimation": "05", "slide-accounts": "09", "slide-software": "19", "slide-documents": "04",
  "case-policy": "04", "case-field": "20", "case-procurement": "16", "case-assets": "19", "case-hr": "11", "case-workstatus": "10", "case-invoice": "14", "case-zoho-crm": "12", "case-zoho-people": "10", "case-people": "10",
  "project-news": "17", "project-n8n": "15", "project-remote": "18", "project-booking": "13", "project-leads": "12", "project-receptionist": "02",
  "home-services": "22", "home-apps": "20", "home-problems": "17", "home-process": "16", "home-portfolio": "12", "home-tech": "18", "home-industries": "22",
  "industry-construction": "05", "industry-accounting": "09", "industry-services": "13", "industry-hr": "11", "industry-smb": "20", "industry-media": "15",
  "about-who": "22", "home-about": "22",
  "hero-portfolio": "09", "hero-casestudies": "16", "hero-services": "22",
  "apps-hero": "20", "apps-portal": "20", "apps-more": "19",
};

const ROOM_OF: Record<string, string> = { "01": "ai", "02": "ai", "03": "ai", "04": "ai", "17": "ai", "05": "estimation", "06": "estimation", "07": "accounts", "08": "accounts", "09": "accounts", "10": "accounts", "14": "accounts", "11": "hrsales", "12": "hrsales", "13": "hrsales" };

export interface Live { scene: string; clip: string; poster: string; rect: { x: number; y: number; w: number; h: number } }

export function liveFor(src: string): Live | null {
  const name = /^\/img\/([\w-]+)\.svg/.exec(src)?.[1];
  const clip = name ? CLIP[name] : undefined;
  if (!clip) return null;
  const room = ROOM_OF[clip] || "software";
  const rect = (layouts as unknown as Record<string, { rect?: Live["rect"] }>)[`card-${room}`]?.rect;
  if (!rect) return null;
  return { scene: `/office/card-${room}.webp?v=1`, clip: `/office/clips/${clip}.mp4`, poster: `/office/screens/${clip}.webp`, rect };
}
