import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { site } from "@/config/site";
import { resourceCoverSrc } from "@/content/resources";
import { resourcePath } from "@/lib/routes";
import { readResourceBySlug } from "@/lib/resources";
import { RecursoView } from "./recurso-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const item = await readResourceBySlug(slug);
  if (!item) return { title: "Recurso no encontrado" };

  const cover = resourceCoverSrc(item);
  const image = cover
    ? new URL(cover, site.url).toString()
    : `${site.url}/og/home.jpg`;
  const customTitle = item.seoTitle.trim();
  const customDescription = item.seoDescription.trim();
  const title = customTitle || item.title;
  const description =
    customDescription || (item.excerpt || item.title).slice(0, 160);
  const url = `${site.url}${resourcePath(item.slug)}`;
  const socialTitle = customTitle || `${item.title} — GRAYBY`;

  return {
    title: customTitle ? { absolute: customTitle } : title,
    description,
    alternates: { canonical: resourcePath(item.slug) },
    openGraph: {
      type: "article",
      siteName: site.wordmark,
      title: socialTitle,
      description,
      url,
      images: [{ url: image, alt: item.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [image],
    },
  };
}

export default async function RecursoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = await readResourceBySlug(slug);
  if (!item) notFound();

  return <RecursoView item={item} />;
}
