import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { ProjectIndex } from "@/components/ProjectList";

export const generateMetadata = (): Promise<Metadata> => pageMeta({ path: "/portfolio", title: "Portfolio: AI Automation Projects", description: "AI automation projects by RushiTech.AI, Pune: news automation, n8n workflows, an appointment voice assistant, lead management and a prediction model." });
export default function Page() {
  return <ProjectIndex kind="portfolio" />;
}
