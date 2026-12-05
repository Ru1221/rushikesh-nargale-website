import type { Metadata } from "next";
import { settings } from "./content";
import { absUrl } from "./helpers";

const SHARE_IMAGE = "/brand/og.jpg?v=1";

/** Title, description, canonical address and social preview of one page. */
export async function pageMeta(o: { title: string; description?: string; path: string; image?: string; absolute?: boolean; type?: "website" | "article" }): Promise<Metadata> {
  const s = await settings();
  const full = o.absolute ? o.title : `${o.title} | ${s.general.siteName}`;
  const description = o.description || s.seo.description;
  // social networks cannot show SVG drawings, so those fall back to the site's own share picture
  const image = o.image && !/\.svg(\?|$)/i.test(o.image) ? o.image : s.seo.ogImage || SHARE_IMAGE;
  return {
    title: o.absolute ? { absolute: o.title } : o.title,
    description,
    alternates: { canonical: absUrl(o.path) },
    openGraph: { type: o.type || "website", siteName: s.general.siteName, locale: "en_IN", url: absUrl(o.path), title: full, description, images: [image] },
    twitter: { card: "summary_large_image", title: full, description, images: [image] },
  };
}
