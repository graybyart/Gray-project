import {
  normalizeNewsHref,
  type NewsBannerPublic,
} from "@/content/news-banners";
import type { ExclusiveVideoPublic } from "@/content/exclusive-videos";
import type { HomeSectionAnchors } from "@/content/site-settings";
import { cloudinaryImageUrl, cloudinarySrcSet } from "@/lib/cloudinary-image";

const HERO_SLIDE_WIDTHS = [800, 1280, 1800] as const;

export type WindbreakerHeroMarkup = {
  slides?: string[];
  bannerUrl?: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function newsItemMarkup(banner: NewsBannerPublic): string {
  const href = normalizeNewsHref(banner.href);
  const tag = href ? "a" : "div";
  const attrs = href
    ? ` href="${escapeHtml(href)}"${
        href.startsWith("http")
          ? ' target="_blank" rel="noreferrer"'
          : ""
      }`
    : "";

  const newsSrcSet = banner.imageUrl
    ? cloudinarySrcSet(banner.imageUrl, [480, 800, 1200])
    : undefined;
  const image = banner.imageUrl
    ? `<img src="${escapeHtml(
        cloudinaryImageUrl(banner.imageUrl, 1200),
      )}"${
        newsSrcSet
          ? ` srcset="${escapeHtml(newsSrcSet)}" sizes="(min-width: 900px) 32vw, 96vw"`
          : ""
      } alt="${escapeHtml(
        banner.title || "Novedad",
      )}" loading="lazy" decoding="async">`
    : "";
  const mediaClass = banner.imageUrl
    ? "wb3-news__media"
    : "wb3-news__media wb3-news__media--empty";

  const captionParts: string[] = [];
  if (banner.title) {
    captionParts.push(
      `<span class="wb3-news__caption-title">${escapeHtml(banner.title)}</span>`,
    );
  }
  if (banner.subtitle) {
    captionParts.push(
      `<span class="wb3-news__caption-sub">${escapeHtml(banner.subtitle)}</span>`,
    );
  }
  const caption =
    captionParts.length > 0
      ? `<span class="wb3-news__caption">${captionParts.join("")}</span>`
      : "";

  return `<li class="wb3-news__slide"><${tag} class="wb3-news__banner"${attrs}><span class="${mediaClass}">${image}${caption}</span></${tag}></li>`;
}

function videoCarouselMarkup(items: readonly ExclusiveVideoPublic[]): string {
  const posters = items.map((item) => item.posterUrl);
  const modals = items.map((item) => item.modal);
  const total = items.length;
  const at = (offset: number) =>
    posters[((offset % total) + total) % total] ?? "";
  const src = (offset: number) => escapeHtml(at(offset));
  const modal = modals[0] ?? "";

  return `<div class="wb3-vc" data-posters='${escapeHtml(
    JSON.stringify(posters),
  )}' data-modals='${escapeHtml(
    JSON.stringify(modals),
  )}' data-index="0">
                            <div class="wb3-vc__stage">
                                <div class="wb3-vc__side wb3-vc__side--prev2" aria-hidden="true"><img data-vc-prev2-img src="${src(-2)}" alt="" loading="lazy" decoding="async"></div>
                                <div class="wb3-vc__side wb3-vc__side--prev" aria-hidden="true"><img data-vc-prev-img src="${src(-1)}" alt="" loading="lazy" decoding="async"></div>
                                <button type="button" class="wb3-vc__arrow wb3-vc__arrow--prev" data-vc-prev aria-label="Vídeo anterior">‹</button>
                                <div class="wb3-vc__poster">
                                    <img data-vc-img src="${src(0)}" alt="Vídeo exclusivo" loading="lazy" decoding="async">
                                    <button type="button" class="wb3-vc__play"${
                                      modal
                                        ? ` data-modal="${escapeHtml(modal)}"`
                                        : ""
                                    } aria-label="Reproducir vídeo">
                                        <svg viewBox="0 0 57 57" aria-hidden="true"><circle cx="28.5" cy="28.5" r="28.5" fill="currentColor"></circle><path d="M21 39.34V18.06L39.43 28.7Z" fill="#fff"></path></svg>
                                    </button>
                                </div>
                                <button type="button" class="wb3-vc__arrow wb3-vc__arrow--next" data-vc-next aria-label="Vídeo siguiente">›</button>
                                <div class="wb3-vc__side wb3-vc__side--next" aria-hidden="true"><img data-vc-next-img src="${src(1)}" alt="" loading="lazy" decoding="async"></div>
                                <div class="wb3-vc__side wb3-vc__side--next2" aria-hidden="true"><img data-vc-next2-img src="${src(2)}" alt="" loading="lazy" decoding="async"></div>
                            </div>
                        </div>`;
}

/**
 * Inserta en el HTML estático de la home las imágenes y los datos del panel
 * antes de enviarlo al navegador. Así no se descargan primero las imágenes
 * de serie para reemplazarlas después por las configuradas.
 */
export function buildWindbreakerMarkup(
  baseHtml: string,
  data: {
    news: readonly NewsBannerPublic[];
    videos: readonly ExclusiveVideoPublic[];
    hero?: WindbreakerHeroMarkup;
    tagline?: string;
    anchors?: HomeSectionAnchors;
  },
): string {
  let html = baseHtml;

  if (data.anchors) {
    html = html.replace(
      'id="novedades"',
      `id="${escapeHtml(data.anchors.news)}"`,
    );
    html = html.replace(
      'id="videos"',
      `id="${escapeHtml(data.anchors.videos)}"`,
    );
  }

  const tagline = (data.tagline ?? "").trim();
  html = html.replace(
    '<p class="wb3-hero-tagline" data-wb3-tagline></p>',
    `<p class="wb3-hero-tagline${tagline ? "" : " is-empty"}" data-wb3-tagline${
      tagline ? "" : ' aria-hidden="true"'
    }>${escapeHtml(tagline)}</p>`,
  );

  const slides = data.hero?.slides;
  if (slides && slides.length >= 3) {
    slides.slice(0, 3).forEach((url, index) => {
      /* Las miniaturas usan una versión chica; las slides principales, srcset. */
      html = html.replaceAll(
        `<img src="/api/home-hero/slide-${index + 1}" alt="" decoding="async">`,
        `<img src="${escapeHtml(
          cloudinaryImageUrl(url, 160),
        )}" alt="" decoding="async">`,
      );
      html = html.replaceAll(
        `src="/api/home-hero/slide-${index + 1}"`,
        `src="${escapeHtml(url)}"`,
      );
    });

    html = html.replace(
      /<img[^>]*class="wb3-hero-slide[^"]*"[^>]*>/g,
      (tag) => {
        const src = /\ssrc="([^"]+)"/.exec(tag)?.[1];
        if (!src) return tag;
        const srcSet = cloudinarySrcSet(src, HERO_SLIDE_WIDTHS);
        if (!srcSet) return tag;
        return tag.replace(
          /\s*\/?>$/,
          (end) => ` srcset="${escapeHtml(srcSet)}" sizes="100vw"${end}`,
        );
      },
    );
  }

  const bannerUrl = data.hero?.bannerUrl?.trim();
  if (bannerUrl) {
    html = html.replaceAll(
      'src="/api/home-hero/banner-1"',
      `src="${escapeHtml(bannerUrl)}"`,
    );
    html = html.replaceAll(
      'data-modal="img:/api/home-hero/banner-1"',
      `data-modal="img:${escapeHtml(bannerUrl)}"`,
    );
  }

  if (data.news.length > 0) {
    const items = data.news.map(newsItemMarkup).join("\n                                ");
    html = html.replace(
      /<ul class="wb3-news__track">[\s\S]*?<\/ul>/,
      `<ul class="wb3-news__track">\n                                ${items}\n                            </ul>`,
    );
  }

  if (data.videos.length > 0) {
    html = html.replace(
      /<div class="wb3-vc"[\s\S]*?(?=\s*<div class="wb3-videos__footer">)/,
      videoCarouselMarkup(data.videos),
    );
  }

  return html;
}
