import type { Metadata, Viewport } from "next";
import { WindbreakerClone } from "./windbreaker-clone";
import { getHomeData } from "@/lib/home-data";
import "./windbreaker.css";

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export const metadata: Metadata = {
  title: "WIND BREAKER — Diseño 3",
  description:
    "Réplica de windbreaker-anime.com como referencia visual del diseño 3.",
  robots: { index: false, follow: false },
};

export default async function Page() {
  const { news, videos, books, hero } = await getHomeData();
  return (
    <>
      <style>{`html, body { background-color: #ffffff !important; color-scheme: light; }`}</style>
      <WindbreakerClone news={news} videos={videos} books={books} hero={hero} />
    </>
  );
}
