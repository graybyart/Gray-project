import type { Metadata, Viewport } from "next";
import { site } from "@/config/site";
import { getHomeData } from "@/lib/home-data";
import { WindbreakerClone } from "./diseno-3/windbreaker-clone";
import { PromoPopup } from "@/components/promo-popup";
import "./diseno-3/windbreaker.css";

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export const metadata: Metadata = {
  title: site.shortName,
  description: site.description,
  alternates: { canonical: "/" },
};

export default async function Page() {
  const { news, videos, books, hero, promos, settings, mediaVersions } =
    await getHomeData();

  return (
    <>
      <style>{`html, body { background-color: #ffffff !important; color-scheme: light; }`}</style>
      {/* Fuentes autoalojadas: solo el subconjunto latino que usa la home. */}
      <link
        rel="preload"
        href="/fonts/home/anton-400.woff2"
        as="font"
        type="font/woff2"
        crossOrigin=""
      />
      <link
        rel="preload"
        href="/fonts/home/m-plus-1p-400.woff2"
        as="font"
        type="font/woff2"
        crossOrigin=""
      />
      <link
        rel="preload"
        href="/api/home-hero/slide-1"
        as="image"
        fetchPriority="high"
      />
      <link
        rel="stylesheet"
        href="https://cdn.jsdelivr.net/npm/yakuhanjp@4.0.0/dist/css/yakuhanjp.css"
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
