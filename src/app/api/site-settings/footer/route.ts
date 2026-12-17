import { readFooterMedia, readSiteSettings } from "@/lib/site-settings";

export const dynamic = "force-dynamic";

/**
 * Enlaces e imágenes públicas del footer (los usa el cliente en páginas sin
 * props): banners, anclas editables y las tres imágenes desde Cloudinary.
 */
export async function GET() {
  const [settings, footerMedia] = await Promise.all([
    readSiteSettings(),
    readFooterMedia(),
  ]);
  return Response.json(
    {
      banner1Href: settings.footer.banner1Href,
      banner2Href: settings.footer.banner2Href,
      sectionAnchors: settings.sectionAnchors,
      footerMedia,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
