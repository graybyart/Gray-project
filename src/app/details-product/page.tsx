import { Suspense } from "react";
import type { Metadata } from "next";
import { site } from "@/config/site";
import { readSiteSettings } from "@/lib/site-settings";
import { DetailsProductView } from "./details-product-d3";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Libros",
  description:
    "Libros de ilustración de autoría: edición completa y tomos individuales en PDF.",
  alternates: { canonical: "/details-product" },
  openGraph: {
    title: "Libros — GRAYBY",
    description:
      "Libros de ilustración de autoría: edición completa y tomos individuales en PDF.",
    url: `${site.url}/details-product`,
    siteName: site.wordmark,
    images: [{ url: `${site.url}/og/home.jpg`, alt: site.wordmark }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Libros — GRAYBY",
    description:
      "Libros de ilustración de autoría: edición completa y tomos individuales en PDF.",
    images: [`${site.url}/og/home.jpg`],
  },
};

function DetailsProductFallback() {
  return <div className="min-h-[50dvh] bg-canvas" aria-hidden="true" />;
}

export default async function DetailsProductPage() {
  const settings = await readSiteSettings();

  return (
    <>
      <Suspense fallback={<DetailsProductFallback />}>
        <DetailsProductView
          menu={settings.menu}
          whatsappPhone={settings.whatsappPhone}
          buyLabel={settings.shop.buyLabel}
          buyLabelEn={settings.shop.buyLabelEn}
          bookNotes={settings.bookNotes}
        />
      </Suspense>
    </>
  );
}
