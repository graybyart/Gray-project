import {
  normalizeNewsHref,
  type NewsBannerPublic,
} from "@/content/news-banners";
import { cloudinaryImageUrl, cloudinarySrcSet } from "@/lib/cloudinary-image";

/**
 * Sustituye los banners estáticos de NOVEDADES por los del panel.
 * Se construye con DOM (nunca innerHTML) para que el texto sea seguro.
 */
export function renderNewsBanners(
  track: HTMLElement,
  banners: readonly NewsBannerPublic[],
): void {
  const fragment = document.createDocumentFragment();

  for (const banner of banners) {
    const slide = document.createElement("li");
    slide.className = "wb3-news__slide";

    const href = normalizeNewsHref(banner.href);
    const link = document.createElement(href ? "a" : "div");
    link.className = "wb3-news__banner";
    if (href) {
      link.setAttribute("href", href);
      if (href.startsWith("http")) {
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noreferrer");
      }
    }

    const media = document.createElement("span");
    media.className = "wb3-news__media";

    if (banner.imageUrl) {
      const img = document.createElement("img");
      img.src = cloudinaryImageUrl(banner.imageUrl, 1200);
      const srcSet = cloudinarySrcSet(banner.imageUrl, [480, 800, 1200]);
      if (srcSet) {
        img.srcset = srcSet;
        img.sizes = "(min-width: 900px) 32vw, 96vw";
      }
      img.alt = banner.title || "Novedad";
      img.loading = "lazy";
      img.decoding = "async";
      media.append(img);
    } else {
      media.classList.add("wb3-news__media--empty");
    }

    if (banner.title || banner.subtitle) {
      const caption = document.createElement("span");
      caption.className = "wb3-news__caption";

      if (banner.title) {
        const title = document.createElement("span");
        title.className = "wb3-news__caption-title";
        title.textContent = banner.title;
        caption.append(title);
      }

      if (banner.subtitle) {
        const subtitle = document.createElement("span");
        subtitle.className = "wb3-news__caption-sub";
        subtitle.textContent = banner.subtitle;
        caption.append(subtitle);
      }

      media.append(caption);
    }

    link.append(media);
    slide.append(link);
    fragment.append(slide);
  }

  track.replaceChildren(fragment);
  track.dataset.index = "0";
  track.style.transform = "";
  track.classList.remove("is-swapping");
}
