"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useLayoutEffect } from "react";
import {
  HorizontalPanel,
  HorizontalScroll,
} from "@/components/horizontal-scroll/horizontal-scroll";
import { indiceFromLibro } from "@/components/home/libros-open-horizontal-indice";
import { Diseno3Footer } from "@/app/diseno-3/diseno-3-footer";
import { resolveWhopPlanId } from "@/content/books";
import {
  getLibroBySlug,
  libroEdicionCompleta,
  libros,
  librosTemas,
} from "@/content/libros";
import { localizeLibro, localizeLibros } from "@/content/libros-i18n";
import {
  siteSettingsDefaults,
  type BookNotes,
  type HomeSectionAnchors,
  type SiteFooterMedia,
  type SiteMenuSettings,
} from "@/content/site-settings";
import { homeSectionHref } from "@/lib/routes";
import { cloudinaryImageUrl } from "@/lib/cloudinary-image";
import { pick, useLang } from "@/lib/i18n";
import { detectArgentina } from "@/lib/geo-client";
import { setVideoModalOpen } from "@/lib/video-modal";
import { siteMenuLinks } from "@/lib/site-menu-links";
import { playPressSound } from "@/app/diseno-3/click-sound";
import { playSelectSound } from "./select-sound";
import "./details-product-d3.css";

const WhopCheckoutModal = dynamic(
  () => import("./whop-checkout").then((mod) => mod.WhopCheckoutModal),
  { ssr: false },
);

const PANEL_VIEWPORT = "md:h-[100dvh] md:min-h-0";

const COMPLETO = libroEdicionCompleta;

const toNumber = (value: string, kind: "ars" | "usd") =>
  kind === "ars"
    ? Number(value.replace(/[^\d]/g, ""))
    : Number(value.replace(/[^\d,]/g, "").replace(",", "."));

const TOTAL_ARS = librosTemas.reduce(
  (sum, tema) => sum + toNumber(tema.precio?.ars ?? "0", "ars"),
  0,
);
const TOTAL_USD = librosTemas.reduce(
  (sum, tema) => sum + toNumber(tema.precio?.usd ?? "0", "usd"),
  0,
);
const COMPLETO_ARS = toNumber(COMPLETO.precio?.ars ?? "0", "ars");
const AHORRO_ARS = TOTAL_ARS - COMPLETO_ARS;
const AHORRO_USD = TOTAL_USD - toNumber(COMPLETO.precio?.usd ?? "0", "usd");
const AHORRO_PCT = Math.round((AHORRO_ARS / TOTAL_ARS) * 100);

const fmtArs = (value: number) =>
  `$${new Intl.NumberFormat("es-AR").format(value)} ARS`;
const fmtUsd = (value: number) =>
  `$${new Intl.NumberFormat("es-AR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} USD`;

const COVERS = [
  "/media/libros/tema-1.jpg",
  "/media/libros/tema-2.jpg",
  "/media/libros/tema-3.jpg",
  "/media/libros/tema-4.jpg",
];

/** Carrusel de medios (imagen o vídeo) con cambio automático y flechas. */
function HeroGallery({
  media,
  alt,
}: {
  media: readonly { type: "image" | "video"; src: string }[];
  alt: string;
}) {
  const { lang } = useLang();
  const [slide, setSlide] = useState(0);

  const goTo = (direction: number) =>
    setSlide((current) => (current + direction + media.length) % media.length);

  return (
    <div className="d3p-gallery">
      <div className="d3p-gallery__frame">
        {media.map((item, index) => {
          const active = index === slide;
          if (item.type === "video") {
            return (
              <video
                key={`${item.src}-${index}`}
                className={`d3p-gallery__img${active ? " is-active" : ""}`}
                src={item.src}
                muted
                loop
                autoPlay={active}
                playsInline
                preload="metadata"
                aria-hidden={active ? undefined : true}
              />
            );
          }
          return (
            <img
              key={`${item.src}-${index}`}
              className={`d3p-gallery__img${active ? " is-active" : ""}`}
              src={cloudinaryImageUrl(item.src, 1600)}
              alt={index === 0 ? alt : `${pick(lang, "Muestra del libro", "Book preview")} ${index}`}
              loading={index === 0 ? "eager" : "lazy"}
              aria-hidden={active ? undefined : true}
            />
          );
        })}
      </div>
      <div className="d3p-gallery__nav">
        <button
          type="button"
          className="d3p-gallery__arrow"
          aria-label={pick(lang, "Imagen anterior", "Previous image")}
          onClick={() => {
            if (media.length > 1) playPressSound();
            goTo(-1);
          }}
        >
          ‹
        </button>
        <button
          type="button"
          className="d3p-gallery__arrow"
          aria-label={pick(lang, "Imagen siguiente", "Next image")}
          onClick={() => {
            if (media.length > 1) playPressSound();
            goTo(1);
          }}
        >
          ›
        </button>
      </div>
    </div>
  );
}

const VIDEOS = ["/media/videos/muestra.mp4", "/media/videos/carga.mp4"];



type TemaVista = {
  n: string;
  titulo: string;
  descripcion: string;
  imagen: string;
  precio?: { readonly ars: string; readonly usd: string };
};

/** Lista de temas a la izquierda y ficha del tema elegido a la derecha. */
function ChapterTopics({ temas }: { temas: readonly TemaVista[] }) {
  const { lang } = useLang();
  const [active, setActive] = useState(0);
  const tema = temas[active] ?? temas[0];
  if (!tema) return null;

  return (
    <div className="d3p-chapter-topics">
      <div className="d3p-chapter-topics__left">
        <p className="d3p-topics__label">{pick(lang, "Temas", "Topics")}</p>
        <ul className="d3p-topics__list" role="tablist">
          {temas.map((item, index) => (
            <li key={item.n}>
              <button
                type="button"
                role="tab"
                aria-selected={index === active}
                className={index === active ? "is-active" : undefined}
                onClick={() => {
                  playSelectSound();
                  setActive(index);
                }}
              >
                <b>{item.n}</b>
                <span>{item.titulo}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="d3p-chapter-topics__right" role="tabpanel">
        <h3 className="d3p-topics__title">{tema.titulo}</h3>
        <p className="d3p-lead">{tema.descripcion}</p>
        <div className="d3p-topics__cover">
          <img
            className="d3p-topics__img"
            src={cloudinaryImageUrl(tema.imagen, 900)}
            alt={`${pick(lang, "Portada", "Cover")} — ${tema.titulo}`}
            loading="lazy"
          />
        </div>
      </div>
    </div>
  );
}

/** Slide 2 de un libro del panel: temas con subtítulo y rango de páginas. */
function TopicGallery({
  images,
  fallback,
  alt,
  resetKey,
}: {
  images: readonly { type: "image" | "video"; src: string }[];
  fallback: string;
  alt: string;
  resetKey: number;
}) {
  const list =
    images.length > 0
      ? images
      : fallback
        ? [{ type: "image" as const, src: fallback }]
        : [];
  const [index, setIndex] = useState(0);

  /* No se desmonta al cambiar de tema: así el marco y el tamaño no parpadean. */
  useEffect(() => {
    setIndex(0);
  }, [resetKey]);

  if (list.length === 0) return null;
  const current = list[index] ?? list[0];
  if (!current) return null;
  const go = (direction: number) => {
    if (list.length > 1) playPressSound();
    setIndex((value) => (value + direction + list.length) % list.length);
  };

  return (
    <div className="d3p-topic-gallery">
      <div className="d3p-topic-gallery__frame">
        {current.type === "video" ? (
          <video
            className="d3p-topic-gallery__media"
            src={current.src}
            muted
            loop
            autoPlay
            playsInline
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            className="d3p-topic-gallery__media"
            src={cloudinaryImageUrl(current.src, 1600)}
            alt={alt}
          />
        )}
        {list.length > 1 ? (
          <>
            <button
              type="button"
              className="d3p-topic-gallery__arrow d3p-topic-gallery__arrow--prev"
              aria-label="Imagen anterior"
              onClick={() => go(-1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="d3p-topic-gallery__arrow d3p-topic-gallery__arrow--next"
              aria-label="Imagen siguiente"
              onClick={() => go(1)}
            >
              ›
            </button>
            <span className="d3p-topic-gallery__count">
              {index + 1} / {list.length}
            </span>
          </>
        ) : null}
      </div>
    </div>
  );
}

function BookTopics({
  topics,
  cover,
}: {
  topics: readonly {
    title: string;
    subtitle: string;
    from: number;
    to: number;
    images: { type: "image" | "video"; src: string }[];
  }[];
  cover: string;
}) {
  const { lang } = useLang();
  const [active, setActive] = useState(0);
  const topic = topics[active] ?? topics[0];
  if (!topic) return null;
  const pad = (value: number) => String(value).padStart(2, "0");

  return (
    <div className="d3p-book-topics">
      <div className="d3p-book-topics__col">
        <header className="d3p-book-topics__head">
          <h3 className="d3p-topics__title">{topic.title}</h3>
          {topic.subtitle ? <p className="d3p-lead">{topic.subtitle}</p> : null}
        </header>

        <div className="d3p-topics-sep" aria-hidden="true" />

        <p className="d3p-topics__label">{pick(lang, "Temas", "Topics")}</p>
        <ul className="d3p-topics__list" role="tablist">
          {topics.map((item, index) => (
            <li key={`${item.title}-${index}`}>
              <button
                type="button"
                role="tab"
                aria-selected={index === active}
                className={index === active ? "is-active" : undefined}
                onClick={() => {
                  playSelectSound();
                  setActive(index);
                }}
              >
                <b>{pad(index + 1)}</b>
                <span className="d3p-topics__item">
                  <span>{item.title}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="d3p-topics__pages">
          {pick(lang, "Páginas", "Pages")} {pad(topic.from)} — {pad(topic.to)}
        </p>
      </div>

      <div className="d3p-book-topics__media" role="tabpanel">
        <TopicGallery
          images={topic.images}
          fallback={cover}
          alt={topic.title}
          resetKey={active}
        />
      </div>

      {/* En mobile las páginas van debajo del carrusel, centradas. */}
      <p className="d3p-topics__pages d3p-topics__pages--mobile">
        {pick(lang, "Páginas", "Pages")} {pad(topic.from)} — {pad(topic.to)}
      </p>
    </div>
  );
}

export type BookDetailData = {
  slug: string;
  title: string;
  detail: string;
  detailTitle: string;
  detailSubtitle: string;
  imageUrl: string;
  topics: {
    title: string;
    subtitle: string;
    from: number;
    to: number;
    images: { type: "image" | "video"; src: string }[];
  }[];
  gallery: { type: "image" | "video"; src: string }[];
  feature1: { type: "image" | "video"; src: string } | null;
  feature2: { type: "image" | "video"; src: string } | null;
  end: {
    eyebrow: string;
    title: string;
    description: string;
    topics: string[];
    priceArs: string;
    priceUsd: string;
    buyUrlArs: string;
    buyUrlUsd: string;
    whopPlanIdArs: string;
    whopPlanIdUsd: string;
    image: { type: "image" | "video"; src: string } | null;
  };
};


export function DetailsProductView({
  initialBook = null,
  menu = siteSettingsDefaults.menu,
  whatsappPhone = siteSettingsDefaults.whatsappPhone,
  buyLabel = siteSettingsDefaults.shop.buyLabel,
  buyLabelEn = siteSettingsDefaults.shop.buyLabelEn,
  bookNotes = siteSettingsDefaults.bookNotes,
  sectionAnchors = siteSettingsDefaults.sectionAnchors,
  footerMedia,
}: {
  initialBook?: BookDetailData | null;
  /** Textos editables del menú del sitio. */
  menu?: SiteMenuSettings;
  /** Número de WhatsApp configurado en el panel. */
  whatsappPhone?: string;
  /** Texto editable del botón de compra. */
  buyLabel?: string;
  buyLabelEn?: string;
  /** Notas al pie del slide 3, en ambos idiomas. */
  bookNotes?: BookNotes;
  /** Anclas editables de las secciones de la home. */
  sectionAnchors?: HomeSectionAnchors;
  /** Logo y banners del footer resueltos (Cloudinary o respaldo directo). */
  footerMedia?: SiteFooterMedia;
}) {
  const searchParams = useSearchParams();
  const { lang, t } = useLang();
  const notes = lang === "en" ? bookNotes.en : bookNotes.es;
  const slug = initialBook?.slug ?? searchParams.get("product") ?? "";
  const libroBase = initialBook
    ? undefined
    : getLibroBySlug(slug) ?? libros[0];
  const libro = libroBase ? localizeLibro(libroBase, lang) : undefined;
  const completo = localizeLibro(COMPLETO, lang);
  const temas = localizeLibros(librosTemas, lang).map((tema, index) => ({
    n: String(index + 1).padStart(2, "0"),
    titulo: tema.titulo,
    descripcion: tema.descripcion,
    imagen: tema.imagen,
    precio: tema.precio,
  }));
  const [activeVideo, setActiveVideo] = useState<string | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutReturnUrl, setCheckoutReturnUrl] = useState("");
  const [isArgentina, setIsArgentina] = useState(false);
  const [countryReady, setCountryReady] = useState(false);

  useEffect(() => {
    let active = true;
    detectArgentina().then((argentina) => {
      if (!active) return;
      setIsArgentina(argentina);
      setCountryReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const galeria: { type: "image" | "video"; src: string }[] = initialBook
    ? initialBook.gallery.length > 0
      ? initialBook.gallery
      : initialBook.imageUrl
        ? [{ type: "image", src: initialBook.imageUrl }]
        : []
    : Array.from(new Set(libro?.imagen ? [libro.imagen, ...COVERS] : COVERS)).map(
        (src) => ({ type: "image" as const, src }),
      );

  const configuredFeatures = initialBook
    ? [initialBook.feature1, initialBook.feature2].filter(
        (media): media is { type: "image" | "video"; src: string } =>
          media !== null,
      )
    : [];
  const features: { type: "image" | "video"; src: string }[] =
    configuredFeatures.length > 0
      ? configuredFeatures
      : VIDEOS.map((src) => ({ type: "video" as const, src }));

  useEffect(() => {
    if (!activeVideo) return;
    setVideoModalOpen(true);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveVideo(null);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
      setVideoModalOpen(false);
    };
  }, [activeVideo]);

  const goBack = () => {
    window.location.assign(
      new URL(
        homeSectionHref(sectionAnchors, "books"),
        window.location.origin,
      ).toString(),
    );
  };

  useLayoutEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    window.scrollTo(0, 0);

    return () => {
      window.history.scrollRestoration = previous;
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
      document.documentElement.classList.remove(
        "lenis",
        "lenis-smooth",
        "lenis-stopped",
        "lenis-scrolling",
      );
    };
  }, [slug]);

  if (!initialBook && !libro) {
    return (
      <div className="d3p d3p__empty">
        <p>{t("No se encontró el producto.")}</p>
      </div>
    );
  }

  const indice = libro ? indiceFromLibro(libro) : undefined;
  const capitulos = indice?.capitulos ?? [];
  /* La edición completa resuelve el contenido en el selector de temas: no
     necesita un panel por capítulo. */
  const visibleChapters = initialBook
    ? []
    : libro?.kind === "completo"
      ? capitulos.slice(0, 1)
      : capitulos;
  const topicsPanels = initialBook?.topics.length ? 1 : 0;
  const panelCount = 1 + visibleChapters.length + topicsPanels;

  const introTitle =
    initialBook
      ? initialBook.detailTitle || initialBook.title
      : libro?.titulo ?? "";
  const introSubtitle =
    initialBook
      ? initialBook.detailSubtitle || initialBook.detail
      : libro?.descripcion ?? "";
  const eyebrow = initialBook
    ? t("Contenido")
    : indice?.tituloSeccion
      ? t(indice.tituloSeccion)
      : t("Contenido");
  const galleryKey = initialBook?.slug ?? libro?.slug ?? "detalle";
  const galleryAlt = libro?.alt ?? initialBook?.title ?? "";

  const end = initialBook?.end;
  const endEyebrow = end?.eyebrow || t("Todo junto");
  const endTitle = end?.title || t("Libro completo");
  const endText =
    end?.description ||
    initialBook?.detail ||
    t(
      "Mi libro “Fundamentos del dibujo” es la guía ideal si dejaste de dibujar hace mucho tiempo o si querés empezar desde cero. No dejes tu pasión por el dibujo: empezá hoy a retomar paso a paso tus prácticas.",
    );
  const endImageSrc =
    end?.image?.src || initialBook?.imageUrl || completo.imagen;
  const endImageAlt = initialBook?.title || completo.alt;
  const endIncludes = initialBook
    ? [
        ...initialBook.topics.map((topic) => topic.title),
        ...(end?.topics ?? []),
      ].filter(Boolean)
    : [
        ...temas.map((tema) => tema.titulo),
        `${completo.paginas} ${t("páginas full color")}`,
      ];
  const endPriceArs = initialBook
    ? end?.priceArs ?? ""
    : completo.precio?.ars ?? "";
  const endPriceUsd = initialBook
    ? end?.priceUsd ?? ""
    : completo.precio?.usd ?? "";
  const endPrice = countryReady
    ? isArgentina
      ? endPriceArs || endPriceUsd
      : endPriceUsd || endPriceArs
    : "";
  const buyText =
    pick(lang, buyLabel, buyLabelEn).trim() || t("Comprar libro completo");
  const hasBuyLink = Boolean(
    initialBook?.end.buyUrlArs || initialBook?.end.buyUrlUsd,
  );
  const whopPlanId =
    initialBook && countryReady
      ? resolveWhopPlanId(
          {
            whopPlanIdArs: end?.whopPlanIdArs ?? "",
            whopPlanIdUsd: end?.whopPlanIdUsd ?? "",
          },
          isArgentina,
        ).trim()
      : "";
  const hasWhopCheckout = Boolean(whopPlanId);

  const openCheckout = () => {
    setCheckoutReturnUrl(
      new URL(
        `/gracias?libro=${encodeURIComponent(slug)}`,
        window.location.origin,
      ).toString(),
    );
    setCheckoutOpen(true);
  };

  return (
    <div className="d3p">
      <button
        type="button"
        className="d3p-back"
        aria-label={t("Volver a libros")}
        onClick={goBack}
      >
        <svg viewBox="0 0 32 16" aria-hidden>
          <path
            d="M30 8H4M11 2 4 8l7 6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {t("Volver")}
      </button>

      <HorizontalScroll
        className="d3p-hscroll"
        desktopMinWidth={1024}
        panelCount={panelCount}
        smoothScroll
        pinAtDocumentStart
        pinClassName={`d3p-pin ${PANEL_VIEWPORT}`}
      >
        <HorizontalPanel className="d3p-panel d3p-panel--intro">
          <div className="d3p-intro">
            <HeroGallery key={galleryKey} media={galeria} alt={galleryAlt} />

            <div className="d3p-intro__copy">
              <p className="d3p-eyebrow">{eyebrow}</p>
              <h1 className="d3p-title">{introTitle}</h1>
              {introSubtitle ? (
                <p className="d3p-lead">{introSubtitle}</p>
              ) : null}

              <div className="d3p-intro__foot">
                <p className="d3p-techniques">{t("Técnicas del libro")}</p>
                <div className="d3p-videos">
                  {features.map((media, index) =>
                    media.type === "video" ? (
                      <button
                        key={`${media.src}-${index}`}
                        type="button"
                        className={`d3p-video${index === 1 ? " d3p-video--b" : ""}`}
                        aria-label={`${t("Reproducir vídeo")} ${index + 1}`}
                        onClick={() => setActiveVideo(media.src)}
                      >
                        <video
                          src={media.src}
                          muted
                          loop
                          playsInline
                          preload="metadata"
                          tabIndex={-1}
                          aria-hidden="true"
                        />
                      </button>
                    ) : (
                      <span
                        key={`${media.src}-${index}`}
                        className={`d3p-video${index === 1 ? " d3p-video--b" : ""}`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={cloudinaryImageUrl(media.src, 900)}
                          alt=""
                          loading="lazy"
                        />
                      </span>
                    ),
                  )}
                </div>

              </div>
            </div>
          </div>

        </HorizontalPanel>

        {initialBook && initialBook.topics.length > 0 ? (
          <HorizontalPanel className="d3p-panel d3p-panel--topics">
            <BookTopics
              topics={initialBook.topics}
              cover={initialBook.imageUrl}
            />
          </HorizontalPanel>
        ) : null}

        {visibleChapters.map((capitulo, index) => (
          <HorizontalPanel
            key={capitulo.numero}
            className={`d3p-panel ${index % 2 === 1 ? "d3p-panel--alt" : ""}`}
          >
            {libro?.kind === "completo" && index === 0 ? (
              <ChapterTopics temas={temas} />
            ) : (
              <div className="d3p-copy">
                <span className="d3p-chapter-num" aria-hidden>
                  {capitulo.numero}
                </span>
                <p className="d3p-chapter-tag">
                  {t("Capítulo")} {capitulo.numero}
                </p>
                <h2 className="d3p-chapter-title">{capitulo.titulo}</h2>
                {capitulo.temas.length > 0 ? (
                  <ol className="d3p-toc">
                    {capitulo.temas.map((tema, temaIndex) => (
                      <li key={tema}>
                        <b>{String(temaIndex + 1).padStart(2, "0")}</b>
                        <span>{tema}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
              </div>
            )}
          </HorizontalPanel>
        ))}
      </HorizontalScroll>

      <section className="d3p-end">
        <div className="d3p-offer">
          <div className="d3p-offer__cover">
            <img
              src={cloudinaryImageUrl(endImageSrc, 900)}
              alt={endImageAlt}
              loading="lazy"
            />
            {!initialBook ? (
              <span className="d3p-offer__seal" aria-hidden>
                −{AHORRO_PCT}%
              </span>
            ) : null}
          </div>

          <div className="d3p-offer__copy">
            <p className="d3p-eyebrow d3p-eyebrow--light">{endEyebrow}</p>
            <h2 className="d3p-end-title">{endTitle}</h2>
            <p className="d3p-end-text">{endText}</p>

            <ul className="d3p-offer__includes">
              {endIncludes.map((topic, index) => (
                <li key={`${topic}-${index}`}>{topic}</li>
              ))}
            </ul>

            <div className="d3p-offer__row">
              {endPrice ? (
                <p className="d3p-offer__price">
                  <b>{endPrice}</b>
                </p>
              ) : null}
              {initialBook && !countryReady ? (
                <button type="button" className="d3p-btn" disabled>
                  {t("Cargando…")}
                </button>
              ) : hasWhopCheckout ? (
                <button
                  type="button"
                  className="d3p-btn"
                  aria-haspopup="dialog"
                  onClick={openCheckout}
                >
                  {buyText}
                  <span aria-hidden>→</span>
                </button>
              ) : hasBuyLink ? (
                <a
                  className="d3p-btn"
                  href={`/ir/${encodeURIComponent(slug)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {buyText}
                  <span aria-hidden>→</span>
                </a>
              ) : (
                <button type="button" className="d3p-btn" disabled>
                  {buyText}
                  <span aria-hidden>→</span>
                </button>
              )}
            </div>

            {!initialBook ? (
              <p className="d3p-offer__saving">
                <span>
                  {t("Ahorrás")} {AHORRO_PCT}%
                </span>{" "}
                {t("Por separado saldría")} <s>{fmtArs(TOTAL_ARS)}</s> ·{" "}
                {t("ahorrás")} <b>{fmtArs(AHORRO_ARS)}</b> ({fmtUsd(AHORRO_USD)})
              </p>
            ) : null}

            {notes.length > 0 ? (
              <ul className="d3p-offer__notes">
                {notes.map((note, index) => (
                  <li key={`${note}-${index}`}>{note}</li>
                ))}
              </ul>
            ) : null}
          </div>

          <nav className="d3p-menu" aria-label={t("Menú del sitio")}>
            <p className="d3p-menu__kicker">{t("Menú")}</p>
            <ul>
              {siteMenuLinks(menu, lang, whatsappPhone, sectionAnchors).map((item) => (
                <li key={item.id}>
                  {item.external ? (
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {item.label}
                    </a>
                  ) : (
                    <Link href={item.href}>{item.label}</Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </section>

      <div className="wb3">
        <Diseno3Footer
          variant="split"
          basePath="/"
          anchors={sectionAnchors}
          brandLogoUrl={footerMedia?.brandLogoUrl}
          footerBanner1Url={footerMedia?.footerBanner1Url}
          footerBanner2Url={footerMedia?.footerBanner2Url}
        />
      </div>

      {checkoutOpen && whopPlanId ? (
        <WhopCheckoutModal
          planId={whopPlanId}
          returnUrl={checkoutReturnUrl}
          bookSlug={slug}
          bookTitle={initialBook?.title ?? ""}
          onClose={() => setCheckoutOpen(false)}
        />
      ) : null}

      {activeVideo ? (
        <div
          className="d3p-modal"
          role="dialog"
          aria-modal="true"
          aria-label={t("Vídeo del libro")}
          onClick={(event) => {
            if (event.target === event.currentTarget) setActiveVideo(null);
          }}
        >
          <button
            type="button"
            className="d3p-modal__close"
            aria-label={t("Cerrar vídeo")}
            onClick={() => setActiveVideo(null)}
          >
            ×
          </button>
          <video
            className="d3p-modal__video"
            src={activeVideo}
            controls
            autoPlay
            playsInline
          />
        </div>
      ) : null}
    </div>
  );
}
