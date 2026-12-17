import { NextResponse } from "next/server";
import { readNewsBanners } from "@/lib/news-banners";
import type { NewsBannerPublic } from "@/content/news-banners";
import { PUBLIC_CACHE } from "@/lib/api-cache";
import { cloudinaryImageUrl } from "@/lib/cloudinary-image";

/** Lista viva de los banners de Novedades para la home. */
export async function GET() {
  const banners = await readNewsBanners();
  const payload: NewsBannerPublic[] = banners.map((banner) => ({
    id: banner.id,
    title: banner.title,
    subtitle: banner.subtitle,
    href: banner.href,
    imageUrl: cloudinaryImageUrl(
      banner.imageUrl ||
        (banner.hasImage
          ? `/api/news-banner/${banner.id}?v=${encodeURIComponent(banner.updatedAt)}`
          : ""),
      1200,
    ),
  }));

  return NextResponse.json(
    { banners: payload },
    { headers: { "Cache-Control": PUBLIC_CACHE } },
  );
}
