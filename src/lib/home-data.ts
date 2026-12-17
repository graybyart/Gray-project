import { unstable_cache } from "next/cache";
import { readBooks } from "@/lib/books";
import {
  readExclusiveVideos,
} from "@/lib/exclusive-videos";
import {
  homeHeroMediaFallback,
  readHomeHeroBannerHref,
  readHomeHeroSource,
  readHomeHeroYoutube,
} from "@/lib/home-hero-store";
import { readNewsBanners } from "@/lib/news-banners";
import { readPromotions } from "@/lib/promotion";
import { readSiteMediaVersions, readSiteSettings } from "@/lib/site-settings";
import { parseTikTokVideoId } from "@/lib/tiktok";
import { parseYoutubeVideoId } from "@/lib/youtube";
import type { BookPublic } from "@/content/books";
import type { ExclusiveVideoPublic } from "@/content/exclusive-videos";
import type { NewsBannerPublic } from "@/content/news-banners";
import { promotionImageUrl, type PromotionPublic } from "@/content/promotion";
import { cloudinaryImageUrl } from "@/lib/cloudinary-image";

export async function getHomeNews(): Promise<NewsBannerPublic[]> {
  const banners = await readNewsBanners();
  return banners.map((banner) => ({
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
}

export async function getHomeVideos(): Promise<ExclusiveVideoPublic[]> {
  const videos = await readExclusiveVideos();
  const payload: ExclusiveVideoPublic[] = [];

  for (const item of videos) {
    const posterUrl = cloudinaryImageUrl(
      item.posterUrl ||
        (item.hasPoster
          ? `/api/exclusive-video/poster/${item.id}?v=${encodeURIComponent(item.updatedAt)}`
          : ""),
      900,
    );
    if (!posterUrl) continue;

    const videoSrc =
      item.videoUrl ||
      (item.hasVideoFile
        ? `/api/exclusive-video/file/${item.id}?v=${encodeURIComponent(item.updatedAt)}`
        : "");
    const youtubeId = videoSrc ? parseYoutubeVideoId(videoSrc) : null;
    const tiktokId = videoSrc ? parseTikTokVideoId(videoSrc) : null;
    const modal = youtubeId
      ? `youtube:${youtubeId}`
      : tiktokId
        ? `tiktok:${tiktokId}`
        : videoSrc
          ? `video:${videoSrc}`
          : `image:${posterUrl}`;

    payload.push({ id: item.id, posterUrl, modal });
  }

  return payload;
}

export async function getHomeBooks(): Promise<BookPublic[]> {
  const books = await readBooks();
  return books
    .map((book) => {
      const imageUrl =
        book.imageUrl ||
        (book.hasImage
          ? `/api/book/${book.id}?v=${encodeURIComponent(book.updatedAt)}`
          : "");
      return {
        id: book.id,
        slug: book.slug,
        title: book.title,
        detail: book.detail,
        detailTitle: book.detailTitle,
        detailSubtitle: book.detailSubtitle,
        seoTitle: book.seoTitle,
        seoDescription: book.seoDescription,
        imageUrl,
        code: book.code,
        note: book.note,
        price: book.price,
        discount: book.discount,
        vertical: book.vertical,
        topics: book.topics,
        gallery: book.gallery,
        feature1: book.feature1,
        feature2: book.feature2,
        end: book.end,
      } satisfies BookPublic;
    })
    .filter((book) => Boolean(book.imageUrl));
}

export async function getHomeHeroConfig(): Promise<{
  youtubeId: string | null;
  hasVideoFile: boolean;
  /** URL directa del vídeo subido (R2) o ruta /api de compatibilidad. */
  videoFileUrl: string;
  bannerHref: string;
  /** URL directa de cada slide: el archivo subido o el asset de respaldo. */
  slides: string[];
  bannerUrl: string;
}> {
  const [youtube, bannerHref, videoSource, slide1, slide2, slide3, bannerSource] =
    await Promise.all([
      readHomeHeroYoutube(),
      readHomeHeroBannerHref(),
      readHomeHeroSource("video"),
      readHomeHeroSource("slide-1"),
      readHomeHeroSource("slide-2"),
      readHomeHeroSource("slide-3"),
      readHomeHeroSource("banner-1"),
    ]);

  return {
    youtubeId: parseYoutubeVideoId(youtube),
    hasVideoFile: Boolean(videoSource),
    videoFileUrl: videoSource ?? "/api/home-hero/video",
    bannerHref,
    slides: [
      slide1 ?? homeHeroMediaFallback["slide-1"] ?? "/api/home-hero/slide-1",
      slide2 ?? homeHeroMediaFallback["slide-2"] ?? "/api/home-hero/slide-2",
      slide3 ?? homeHeroMediaFallback["slide-3"] ?? "/api/home-hero/slide-3",
    ].map((url) => cloudinaryImageUrl(url, 1800)),
    bannerUrl: cloudinaryImageUrl(
      bannerSource ??
        homeHeroMediaFallback["banner-1"] ??
        "/api/home-hero/banner-1",
      600,
    ),
  };
}

export async function getHomePromos(): Promise<PromotionPublic[]> {
  const promos = await readPromotions();
  return promos
    .filter(
      (promo) =>
        promo.enabled && (promo.hasImage || promotionImageUrl(promo.imageUrl)),
    )
    .map((promo) => ({
      enabled: true,
      confetti: promo.confetti,
      title: promo.title,
      description: promo.description,
      imageUrl: cloudinaryImageUrl(
        promotionImageUrl(promo.imageUrl) ||
          (promo.hasImage
            ? `/api/promotion/image/${promo.id}?v=${encodeURIComponent(promo.updatedAt)}`
            : ""),
        900,
      ),
      version: promo.updatedAt,
    }));
}

async function loadHomeData() {
  const [news, videos, books, hero, promos, settings, mediaVersions] =
    await Promise.all([
      getHomeNews(),
      getHomeVideos(),
      getHomeBooks(),
      getHomeHeroConfig(),
      getHomePromos(),
      readSiteSettings(),
      readSiteMediaVersions(),
    ]);

  return { news, videos, books, hero, promos, settings, mediaVersions };
}


/**
 * La home cambia desde el panel, no en cada visita. Se cachea y las acciones
 * del panel invalidan `home-data` al guardar.
 */
export const getHomeData = unstable_cache(loadHomeData, ["home-data"], {
  revalidate: 120,
  tags: ["home-data"],
});
