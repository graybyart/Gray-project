import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import {
  readBookBySlugPublic,
  readBookSlugTargetPublic,
  readBooks,
} from "@/lib/books";
import { readFooterMedia, readSiteSettings } from "@/lib/site-settings";
import { bookPath } from "@/lib/routes";
import { site } from "@/config/site";
import { JsonLd, bookJsonLd } from "@/components/seo/json-ld";
import { DetailsProductView } from "@/app/details-product/details-product-d3";

/** Prerenderiza las fichas conocidas; las nuevas usan el shell y se cachean. */
export async function generateStaticParams() {
  try {
    const books = await readBooks();
    const slugs = books.map((book) => book.slug).filter(Boolean);
    if (slugs.length > 0) {
      return slugs.map((slug) => ({ slug }));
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
  const customTitle = (book?.seoTitle ?? "").trim();
  const customDescription = (book?.seoDescription ?? "").trim();
  const title =
    customTitle ||
    (book ? book.detailTitle || book.title : "Detalle de producto");
  const description =
    customDescription ||
    (book ? (book.detailSubtitle || book.detail).slice(0, 160) : undefined);
  const cover = book
    ? book.imageUrl ||
      (book.hasImage
        ? `/api/book/${book.id}?v=${encodeURIComponent(book.updatedAt)}`
        : "")
    : "";
  const image = cover
    ? new URL(cover, site.url).toString()
    : `${site.url}/og/home.jpg`;
  const canonicalPath = bookPath(book?.slug ?? slug);
  const url = `${site.url}${canonicalPath}`;
  const socialTitle = customTitle || `${title} — GRAYBY`;

  return {
    title: customTitle ? { absolute: customTitle } : title,
    description,
    alternates: { canonical: canonicalPath },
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
  if (!book) {
    const target = await readBookSlugTargetPublic(slug);
    if (target && target !== slug) permanentRedirect(bookPath(target));
    notFound();
  }

  const [settings, footerMedia] = await Promise.all([
    readSiteSettings(),
    readFooterMedia(),
  ]);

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
          sectionAnchors={settings.sectionAnchors}
          footerMedia={footerMedia}
          initialBook={{
            slug: book.slug,
            title: book.title,
            detail: book.detail,
            detailTitle: book.detailTitle,
            detailSubtitle: book.detailSubtitle,
            imageUrl:
              book.imageUrl ||
              (book.hasImage
                ? `/api/book/${book.id}?v=${encodeURIComponent(book.updatedAt)}`
                : ""),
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
