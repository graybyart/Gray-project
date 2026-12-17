import type { Metadata } from "next";
import { site } from "@/config/site";
import { readResources } from "@/lib/resources";
import { readSiteSettings } from "@/lib/site-settings";
import { RecursosView } from "./recursos-view";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await readSiteSettings();
  const customTitle = settings.seo.resourcesTitle.trim();
  const title = customTitle || "Recursos";
  const description =
    settings.seo.resourcesDescription.trim() ||
    "Notas, guías y archivos descargables. Artículos con texto, imágenes y PDFs.";
  const socialTitle = customTitle || "Recursos — GRAYBY";

  return {
    title: customTitle ? { absolute: customTitle } : title,
    description,
    alternates: { canonical: "/recursos" },
    openGraph: {
      type: "website",
      siteName: site.wordmark,
      title: socialTitle,
      description,
      url: `${site.url}/recursos`,
      images: [
        {
          url: `${site.url}/og/home.jpg`,
          width: 1200,
          height: 630,
          alt: "GRAYBY — Dibujo, libros y recursos",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
      images: [`${site.url}/og/home.jpg`],
    },
    robots: { index: true, follow: true },
  };
}

export const dynamic = "force-dynamic";

export default async function Page() {
  const items = await readResources();
  return <RecursosView items={items} />;
}
