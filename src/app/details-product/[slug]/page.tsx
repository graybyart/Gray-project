import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { readBookBySlugPublic, readBooks } from "@/lib/books";
import { readSiteSettings } from "@/lib/site-settings";
import { site } from "@/config/site";
import { JsonLd, bookJsonLd } from "@/components/seo/json-ld";
import { DetailsProductView } from "../details-product-d3";

/** Prerenderiza las fichas conocidas; las nuevas usan el shell y se cachean. */
export async function generateStaticParams() {
  try {
    const books = await readBooks();
    if (books.length > 0) {
      return books.map((book) => ({ slug: book.slug }));
    }
  } catch {
    /* En build sin Supabase se usa el fallback de abajo. */
  }
  return [{ slug: "window-seat" }];
}

export const revalidate = 120;


function DetailFallback() {
  return <div className="min-h-[50dvh] bg-canvas" aria-hidden="true" />;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const book = await readBookBySlugPublic(slug);
  const title = book ? book.detailTitle || book.title : "Detalle de producto";
  const description = book
    ? (book.detailSubtitle || book.detail).slice(0, 160)
    : undefined;
  const cover = book
    ? book.hasImage
      ? `/api/book/${book.id}?v=${encodeURIComponent(book.updatedAt)}`
      : book.imageUrl
    : "";
  const image = cover
    ? new URL(cover, site.url).toString()
    : `${site.url}/og/home.jpg`;
  const url = `${site.url}/details-product/${slug}`;
  const socialTitle = `${title} — GRAYBY`;

  return {
    title,
    description,
    alternates: { canonical: `/details-product/${slug}` },
    openGraph: {
      type: "article",
      siteName: site.wordmark,
      title: socialTitle,
      description,
      url,
      images: [{ url: image, alt: book?.title ?? title }],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [image],
    },
  };
}

export default async function BookDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const book = await readBookBySlugPublic(slug);
  if (!book) notFound();

  const settings = await readSiteSettings();

  return (
    <>
      <JsonLd data={bookJsonLd(book)} />
      <Suspense fallback={<DetailFallback />}>
        <DetailsProductView
          menu={settings.menu}
          whatsappPhone={settings.whatsappPhone}
          buyLabel={settings.shop.buyLabel}
          buyLabelEn={settings.shop.buyLabelEn}
          bookNotes={settings.bookNotes}
          initialBook={{
            slug: book.slug,
            title: book.title,
            detail: book.detail,
            detailTitle: book.detailTitle,
            detailSubtitle: book.detailSubtitle,
            imageUrl: book.hasImage
              ? `/api/book/${book.id}?v=${encodeURIComponent(book.updatedAt)}`
              : book.imageUrl,
            topics: book.topics,
            gallery: book.gallery,
            feature1: book.feature1,
            feature2: book.feature2,
            end: book.end,
          }}
        />
      </Suspense>
    </>
  );
}
