import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { Breadcrumbs, PageHero } from "@/components/ui";

export const generateMetadata = (): Promise<Metadata> =>
  pageMeta({ path: "/privacy", title: "Privacy Policy", description: "How RushiTech.AI collects, uses and protects information, including data from connected social accounts." });

const EMAIL = "rushitechai@gmail.com";

export default function PrivacyPage() {
  return (
    <>
      <PageHero eyebrow="Legal" title="Privacy Policy" subtitle="What we collect, why, and how you can control it." />
      <Breadcrumbs trail={[{ label: "Privacy Policy" }]} />
      <div className="container-x max-w-3xl space-y-8 py-12 leading-relaxed text-slate-700 dark:text-slate-300">
        <p>RushiTech.AI (Pune, India) builds AI automation for businesses. This policy explains how information is handled on this website and in our internal social media tools.</p>

        <section>
          <h2 className="mb-2 text-xl font-semibold">Information you give us</h2>
          <p>When you use the contact, booking or review forms we receive the details you type, such as your name, email, phone number and message. We use them only to reply to you and to deliver the service you asked about.</p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold">Connected social accounts</h2>
          <p>Our team connects its own LinkedIn, Facebook and Instagram accounts to publish posts. Access tokens are stored encrypted and are used only to publish and schedule our own content. We do not sell data from these platforms and do not share it with third parties. Disconnecting an account in the admin panel removes its stored token.</p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold">Cookies and analytics</h2>
          <p>We use basic cookies for the admin login and may use privacy-friendly analytics to understand which pages are useful.</p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold">Retention and your rights</h2>
          <p>We keep enquiries only as long as needed to respond and follow up. You can ask us to access, correct or delete your information at any time.</p>
        </section>

        <section id="data-deletion">
          <h2 className="mb-2 text-xl font-semibold">Data deletion</h2>
          <p>To request deletion of any information we hold about you, email <a className="underline" href={`mailto:${EMAIL}`}>{EMAIL}</a> with the subject "Delete my data". We will confirm once it is done.</p>
        </section>

        <section>
          <h2 className="mb-2 text-xl font-semibold">Contact</h2>
          <p>Questions about this policy: <a className="underline" href={`mailto:${EMAIL}`}>{EMAIL}</a>.</p>
        </section>
      </div>
    </>
  );
}
