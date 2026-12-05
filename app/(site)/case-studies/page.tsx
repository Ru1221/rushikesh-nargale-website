import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { ProjectIndex } from "@/components/ProjectList";

export const generateMetadata = (): Promise<Metadata> => pageMeta({ path: "/case-studies", title: "Case Studies: Custom Business Apps", description: "How custom business apps solve everyday problems: policy questions, procurement, field reporting, asset tracking, HR and Tally dashboards." });
export default function Page() {
  return <ProjectIndex kind="case_study" />;
}
