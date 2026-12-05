import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { list } from "@/lib/content";
import { ProjectDetail } from "@/components/ProjectList";

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params;
  const p = (await list("project")).find((x) => x.slug === params.slug);
  if (!p) return { title: "Not found", robots: { index: false } };
  const d = p.data;
  return pageMeta({ path: `/case-studies/${p.slug}`, title: d.seoTitle || d.title, absolute: !!d.seoTitle, description: d.metaDescription || d.description, image: d.images?.[0] });
}
export default async function Page(props: { params: Promise<{ slug: string }> }) {
  const params = await props.params;
  return <ProjectDetail kind="case_study" slug={params.slug} />;
}
