import { Suspense } from "react";
import type { Metadata } from "next";
import { site } from "@/config/site";
import { readFooterMedia, readSiteSettings } from "@/lib/site-settings";
import { LIBROS_PATH } from "@/lib/routes";
import { DetailsProductView } from "@/app/details-product/details-product-d3";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await readSiteSettings();
  const customTitle = settings.seo.booksTitle.trim();
  const title = customTitle || "Libros";
  const description =
    settings.seo.booksDescription.trim() ||
    "Libros de ilustración de autoría: edición completa y tomos individuales en PDF.";
  const socialTitle = customTitle || "Libros — GRAYBY";

  return {
    title: customTitle ? { absolute: customTitle } : title,
    description,
    alternates: { canonical: LIBROS_PATH },
    openGraph: {
      title: socialTitle,
      description,
      url: `${site.url}${LIBROS_PATH}`,
      siteName: site.wordmark,
      images: [{ url: `${site.url}/og/home.jpg`, alt: site.wordmark }],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [`${site.url}/og/home.jpg`],
    },
  };
}

function DetailsProductFallback() {
  return <div className="min-h-[50dvh] bg-canvas" aria-hidden="true" />;
}

export default async function LibrosPage() {
  const [settings, footerMedia] = await Promise.all([
    readSiteSettings(),
    readFooterMedia(),
  ]);

  return (
    <>
      <Suspense fallback={<DetailsProductFallback />}>
        <DetailsProductView
          menu={settings.menu}
          whatsappPhone={settings.whatsappPhone}
          buyLabel={settings.shop.buyLabel}
          buyLabelEn={settings.shop.buyLabelEn}
          bookNotes={settings.bookNotes}
          sectionAnchors={settings.sectionAnchors}
          footerMedia={footerMedia}
        />
      </Suspense>
    </>
  );
}
