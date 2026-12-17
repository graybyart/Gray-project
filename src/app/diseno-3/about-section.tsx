"use client";

import { useEffect, useRef } from "react";
import { parseYoutubeVideoId } from "@/lib/youtube";
import { useLang } from "@/lib/i18n";
import { autoTextColor } from "@/lib/section-colors";
import type { SiteSettings } from "@/content/site-settings";
import { fitLetterTitle, LetterTitle } from "./letter-title";
import { cloudinaryImageUrl } from "@/lib/cloudinary-image";
import "./about-section.css";

type AboutSettings = SiteSettings["about"];

function posterFor(settings: AboutSettings, images: string[]): string {
  if (settings.posterUrl.trim()) {
    return cloudinaryImageUrl(settings.posterUrl.trim(), 1600);
  }
  const youtubeId = parseYoutubeVideoId(settings.videoUrl);
  if (youtubeId) return `https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`;
  return cloudinaryImageUrl(images[0] ?? "", 1600);
}

function modalFor(settings: AboutSettings): string {
  const video = settings.videoUrl.trim();
  if (!video) return "";
  const youtubeId = parseYoutubeVideoId(video);
  return youtubeId ? `youtube:${youtubeId}` : `video:${video}`;
}

function AboutCarousel({ images, label }: { images: string[]; label: string }) {
  const trackRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const amount = Math.max(240, track.clientWidth * 0.7);
    track.scrollBy({ left: direction * amount, behavior: "smooth" });
  };

  return (
    <div className="wb3-about-carousel" aria-label={label}>
      <div className="wb3-about-carousel__track" ref={trackRef}>
        {images.map((src, index) => (
          <figure className="wb3-about-carousel__item" key={`${src}-${index}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" loading="lazy" decoding="async" />
          </figure>
        ))}
      </div>
      {images.length > 1 ? (
        <>
          <button
            type="button"
            className="wb3-about-carousel__arrow wb3-about-carousel__arrow--prev"
            onClick={() => scroll(-1)}
            aria-label="Imagen anterior"
          >
            ‹
          </button>
          <button
            type="button"
            className="wb3-about-carousel__arrow wb3-about-carousel__arrow--next"
            onClick={() => scroll(1)}
            aria-label="Imagen siguiente"
          >
            ›
          </button>
        </>
      ) : null}
    </div>
  );
}


/**
 * Sección final "Sobre mí". Reemplaza el bloque de la película del clon y se
 * alimenta desde Configuraciones: texto, vídeo a todo el ancho o carrusel.
 */
export function AboutSection({
  settings,
  images,
  backgroundImage,
  anchor = "sobre-mi",
}: {
  settings: AboutSettings;
  images: string[];
  backgroundImage: string | null;
  /** Ancla editable de la sección (Panel → Configuraciones). */
  anchor?: string;
}) {
  const { lang } = useLang();
  const isEn = lang === "en";
  const eyebrow = isEn ? settings.eyebrowEn : settings.eyebrow;
  const title = isEn ? settings.titleEn : settings.title;
  const subtitle = isEn ? settings.subtitleEn : settings.subtitle;
  const text = isEn ? settings.textEn : settings.text;
  const ctaLabel = isEn ? settings.ctaLabelEn : settings.ctaLabel;

  const modal = modalFor(settings);
  const poster = posterFor(settings, images);
  const showCarousel = settings.mode === "carousel" && images.length > 0;
  const autoForeground = autoTextColor(settings.background, {
    hasImage: Boolean(backgroundImage),
  });
  const titleColor = settings.titleColor || autoForeground;
  const textColor = settings.textColor || autoForeground;

  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const element = titleRef.current;
    if (!element) return;

    const fit = () => fitLetterTitle(element);
    fit();
    window.addEventListener("resize", fit);
    document.fonts?.ready.then(fit).catch(() => {});

    return () => window.removeEventListener("resize", fit);
  }, [title]);

  return (
    <main id={anchor} className="l-main l-main--top">
      <div
        className="l-section l-section--top_movie p-top_movie wb3-about"
        style={{
          color: textColor,
          backgroundColor: settings.background || undefined,
          backgroundImage: backgroundImage
            ? `url("${backgroundImage}")`
            : undefined,
          backgroundSize: backgroundImage ? "cover" : undefined,
          backgroundPosition: backgroundImage ? "center" : undefined,
        }}
      >
        <div className="l-section__inner">
          <div className="wb3-movie-head js-animation is-active">
            {eyebrow ? (
              <p className="wb3-about-eyebrow">{eyebrow}</p>
            ) : null}
            <h2
              ref={titleRef}
              className="wb3-movie-title"
              aria-label={title}
              style={{ color: titleColor }}
            >
              <LetterTitle
                title={title}
                letterClassName="wb3-movie-title__char"
                baseDelay={0.05}
                stepDelay={0.05}
              />
            </h2>
            {subtitle ? (
              <p className="wb3-movie-subtitle">{subtitle}</p>
            ) : null}
          </div>

          {showCarousel ? (
            <div className="js-animation is-active">
              <AboutCarousel images={images} label={title} />
            </div>
          ) : poster || modal ? (
            <div className="p-top_movie-media js-animation is-active">
              <div
                className="p-top_movie-media__inner"
                style={
                  poster ? { backgroundImage: `url("${poster}")` } : undefined
                }
                data-modal={modal || undefined}
              >
                {modal ? (
                  <button
                    type="button"
                    className="wb3-movie-play"
                    aria-label="Reproducir vídeo"
                  >
                    <svg viewBox="0 0 57 57" aria-hidden="true">
                      <circle
                        cx="28.5"
                        cy="28.5"
                        r="28.5"
                        fill="currentColor"
                      />
                      <path d="M21 39.34V18.06L39.43 28.7Z" fill="#000" />
                    </svg>
                  </button>
                ) : null}
                {modal ? (
                  <div className="p-top_movie-media__text">PLAY</div>
                ) : null}
              </div>
            </div>
          ) : null}

          {text ? <p className="wb3-about-text">{text}</p> : null}

          {settings.ctaHref ? (
            <div className="wb3-movie-more">
              <a
                className="wb3-movie-more__btn"
                href={settings.ctaHref}
                {...(settings.ctaHref.startsWith("http")
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
              >
                {ctaLabel || (isEn ? "See more" : "Ver más")}
              </a>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
