import type { Metadata, Viewport } from "next";
import { site } from "@/config/site";
import { getHomeData } from "@/lib/home-data";
import { readSiteSettings } from "@/lib/site-settings";
import { cloudinarySrcSet } from "@/lib/cloudinary-image";
import { WindbreakerClone } from "./diseno-3/windbreaker-clone";
import { PromoPopup } from "@/components/promo-popup";
import "./diseno-3/windbreaker.css";

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export async function generateMetadata(): Promise<Metadata> {
  const settings = await readSiteSettings();
  const title = settings.seo.homeTitle || site.shortName;
  const description = settings.seo.homeDescription || site.description;

  return {
    title,
    description,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      locale: "es_ES",
      url: site.url,
      siteName: site.wordmark,
      title,
      description,
      images: [
        {
          url: "/og/home.jpg",
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/og/home.jpg"],
    },
  };
}

export default async function Page() {
  const { news, videos, books, hero, promos, settings, mediaVersions } =
    await getHomeData();
  const heroPreload = hero.slides?.[0] ?? "/api/home-hero/slide-1";
  const heroPreloadSrcSet = cloudinarySrcSet(heroPreload, [800, 1280, 1800]);

  return (
    <>
      <style>{`html, body { background-color: #ffffff !important; color-scheme: light; }`}</style>
      <link
        rel="preload"
        href={heroPreload}
        imageSrcSet={heroPreloadSrcSet}
        imageSizes="100vw"
        as="image"
        fetchPriority="high"
      />
      <h1 className="sr-only">
        {site.wordmark} — {site.description}
      </h1>
      <WindbreakerClone
        news={news}
        videos={videos}
        books={books}
        hero={hero}
        settings={settings}
        mediaVersions={mediaVersions}
      />
      <PromoPopup promos={promos} />
    </>
  );
}
