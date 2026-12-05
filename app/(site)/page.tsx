import type { Metadata } from "next";
import { preload } from "react-dom";
import { pageMeta } from "@/lib/seo";
import { getAny } from "@/lib/content";
import { list } from "@/lib/content";
import { Sections } from "@/components/Sections";
import GalleryWalk from "@/components/GalleryWalk";
import { galleryStops, GALLERY_FRAMES, GALLERY_STEPS, GALLERY_VERSION } from "@/lib/gallery";
import type { Section } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const p = (await list("page")).find((x) => x.slug === "home");
  return pageMeta({ path: "/", absolute: true, title: p?.data.seoTitle || "Smart Business Automation", description: p?.data.metaDescription, image: p?.data.ogImage });
}

export default async function Home() {
  const page = (await list("page")).find((x) => x.slug === "home") ?? (await getAny("page", "home"));
  const sections: Section[] = page?.data.sections || [];
  // The large hero of the home page is shown in the gallery reception; its text stays editable in the admin.
  const hero = sections.find((s) => s.type === "hero" && !s.compact && !s.hidden);
  if (!hero) return <Sections sections={sections} />;
  const [services, categories] = await Promise.all([list("service"), list("category")]);
  preload(`/gallery/stop-0.webp?v=${GALLERY_VERSION}`, { as: "image", fetchPriority: "high" }); // the first room appears sooner
  return (
    <>
      <GalleryWalk
        hero={{ eyebrow: hero.eyebrow, title: hero.title, subtitle: hero.subtitle, primaryLabel: hero.primaryLabel, primaryHref: hero.primaryHref, secondaryLabel: hero.secondaryLabel, secondaryHref: hero.secondaryHref }}
        stops={galleryStops(categories, services)}
        steps={GALLERY_STEPS}
        version={GALLERY_VERSION}
        frames={GALLERY_FRAMES}
      />
      <Sections sections={sections.filter((s) => s !== hero)} />
    </>
  );
}
