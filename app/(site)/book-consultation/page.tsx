import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { serviceNames } from "@/lib/helpers";
import InquiryForm from "@/components/InquiryForm";
import { Breadcrumbs, PageHero } from "@/components/ui";

export const generateMetadata = (): Promise<Metadata> => pageMeta({ path: "/book-consultation", title: "Book a Consultation", description: "Request a consultation about your automation or software project with RushiTech.AI. Choose a date, a time and how you want to be contacted." });

export default async function Consultation(props: { searchParams: Promise<{ topic?: string }> }) {
  const { topic } = await props.searchParams;
  const names = await serviceNames();
  return (
    <>
      <PageHero eyebrow="Consultation" title="Book a consultation" subtitle="Share a few details and a preferred time. We will contact you to confirm — a request is not a confirmed booking." image="/img/hero-consult.svg" />
      <Breadcrumbs trail={[{ label: "Book a Consultation" }]} />
      <div className="container-x max-w-2xl py-12">
        <InquiryForm type="consultation" services={names} message={topic === "ai-office" ? "I would like to build a digital AI office for my company." : undefined} />
      </div>
    </>
  );
}
