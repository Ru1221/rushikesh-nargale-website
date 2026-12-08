import positions from "./office-agents.json";

/**
 * The digital AI office (/office): who sits where, what each agent does and what it passes on.
 * Positions are percentages of public/office-ai/office.webp (rendered from the company's own 3D model).
 */
export interface Agent {
  key: string;
  tag: string;
  title: string;
  summary: string;
  tasks: string[];
  to: string;
  sends: string;
  /** website page with the matching service */
  href?: string;
  photo?: string;
}

export const AGENTS: Agent[] = [
  { key: "reception", tag: "Reception", title: "AI Reception Agent", summary: "The first point of contact for every visitor.", tasks: ["Greets visitors and answers first questions", "Captures the enquiry details", "Books appointments"], to: "sales", sends: "Enquiry", href: "/appointment-automation" },
  { key: "sales", tag: "Sales", title: "AI Sales Agent", summary: "Keeps every lead moving.", tasks: ["Follows up new leads on time", "Drafts proposals", "Keeps the sales pipeline updated"], to: "estimation", sends: "Lead details", href: "/sales-automation" },
  { key: "marketing", tag: "Marketing", title: "AI Marketing Agent", summary: "Plans campaigns and brings in new leads.", tasks: ["Plans campaigns", "Collects new leads", "Reports what is working"], to: "sales", sends: "New leads", href: "/workflow-automation" },
  { key: "content", tag: "Content", title: "AI Content Agent", summary: "Prepares drafts your team can review.", tasks: ["Writes posts and brochures", "Prepares email drafts", "Keeps a content calendar"], to: "marketing", sends: "Drafts", href: "/ai-automation" },
  { key: "research", tag: "Research", title: "AI Research Agent", summary: "Reads and summarises what matters.", tasks: ["Studies the market", "Compares competitors", "Summarises long documents"], to: "marketing", sends: "Insights", href: "/document-ai" },
  { key: "estimation", tag: "Estimation", title: "AI Estimation Agent", summary: "Turns requirements into quotations.", tasks: ["Helps fill the BOQ", "Checks quantities", "Prepares quotation drafts"], to: "accounts", sends: "Quotation", href: "/ai-estimation" },
  { key: "tender", tag: "Tender", title: "AI Tender Agent", summary: "Watches for the right tenders.", tasks: ["Finds suitable tenders", "Filters them by your profile", "Tracks closing dates"], to: "estimation", sends: "Tender details", href: "/ai-tender-agent" },
  { key: "accounts", tag: "Accounts", title: "AI Accounts Agent", summary: "Prepares accounting data for review.", tasks: ["Matches bank and ledger entries", "Prepares invoice and GST data", "Works with Tally and Zoho"], to: "director", sends: "Invoice summary", href: "/accounts-automation" },
  { key: "projects", tag: "Projects", title: "AI Project Agent", summary: "Plans the work and tracks delivery.", tasks: ["Breaks work into tasks", "Tracks progress", "Reminds owners about pending items"], to: "software", sends: "Task list", href: "/business-automation" },
  { key: "software", tag: "Software", title: "AI Software Agent", summary: "Connects your tools and keeps them running.", tasks: ["Builds automations", "Connects apps through APIs", "Watches for errors"], to: "data", sends: "System logs", href: "/software-integration" },
  { key: "support", tag: "Support", title: "AI Support Agent", summary: "Helps customers and escalates when needed.", tasks: ["Answers common questions", "Logs support tickets", "Hands complex cases to a person"], to: "projects", sends: "Tickets", href: "/ai-chatbots" },
  { key: "hr", tag: "HR", title: "AI HR Agent", summary: "Takes the routine out of hiring and HR.", tasks: ["Screens applications", "Plans interviews", "Answers leave and policy questions"], to: "admin", sends: "Joining details", href: "/hr-automation" },
  { key: "admin", tag: "Admin", title: "AI Admin Agent", summary: "Keeps office records in order.", tasks: ["Handles office requests", "Keeps records updated", "Prepares monthly reports"], to: "accounts", sends: "Expenses", href: "/mis-reports" },
  { key: "meeting", tag: "Meetings", title: "AI Meeting Agent", summary: "Makes sure meetings lead to action.", tasks: ["Schedules meetings", "Notes action points", "Sends follow-ups"], to: "projects", sends: "Action points", href: "/ai-agents" },
  { key: "legal", tag: "Legal", title: "AI Legal Agent", summary: "Flags points a person should check.", tasks: ["Reads contracts", "Highlights unusual clauses", "Tracks compliance dates"], to: "director", sends: "Risk notes", href: "/document-ai" },
  { key: "data", tag: "AI Data Core", title: "AI Data Core", summary: "The shared memory of the office.", tasks: ["Keeps shared information in one place", "Every agent reads and updates it", "Access is controlled"], to: "sales", sends: "Shared records", href: "/custom-software" },
  { key: "manager", tag: "Manager", title: "Rutuja Nargale, Manager", summary: "Looks after accounts work and daily operations.", tasks: ["Checks accounting and GST data", "Reviews the daily status from the agents", "Skilled in Tally, Zoho Books, Xero and Excel"], to: "director", sends: "Daily status", href: "/team", photo: "/team/rutuja.jpg" },
  { key: "director", tag: "Director", title: "Rushikesh Nargale, Director", summary: "AI Automation Specialist. People stay in charge.", tasks: ["Designs the automation for each client", "Reviews what the agents prepare", "Gives the final approval"], to: "manager", sends: "Approvals", href: "/team", photo: "/team/rushikesh.jpg" },
];

export const SPOTS = positions as unknown as Record<string, [number, number]>;
export const CHAIN = ["reception", "sales", "estimation", "accounts", "director"];
