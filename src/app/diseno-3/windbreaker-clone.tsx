"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type Lenis from "lenis";
import Swiper from "swiper";
import { EffectFade, Pagination, Thumbs } from "swiper/modules";
import { WINDBREAKER_HTML } from "./windbreaker-markup";
import { buildWindbreakerMarkup } from "./windbreaker-dynamic-markup";
import { syncExclusiveVideoPlay } from "./exclusive-videos-render";
import type { BookPublic } from "@/content/books";
import type { NewsBannerPublic } from "@/content/news-banners";
import type { ExclusiveVideoPublic } from "@/content/exclusive-videos";
import {
  siteMediaKeys,
  siteSettingsDefaults,
  type SiteMediaKey,
  type SiteMediaVersions,
  type SiteSettings,
} from "@/content/site-settings";
import { LandsideSection } from "./landside-section";
import { AboutSection } from "./about-section";
import { playPressSound } from "./click-sound";
import { useSmoothScroll } from "./use-smooth-scroll";
import { Diseno3Footer } from "./diseno-3-footer";
import { WindbreakerHeroVideo } from "./windbreaker-hero-video";
import { applyMarkupTranslations, useLang } from "@/lib/i18n";
import { setVideoModalOpen } from "@/lib/video-modal";
import { autoTextColor } from "@/lib/section-colors";
import { siteMenuLinks } from "@/lib/site-menu-links";
import {
  applyHomeAnchors,
  resolveLegacyHomeAnchor,
} from "@/lib/routes";
import { fitLetterTitle, setLetterTitle } from "./letter-title";
import { cloudinaryImageUrl } from "@/lib/cloudinary-image";
import "./windbreaker-extra.css";

/** power2.inOut: la curva del intro del héroe en denkimokuroku.jp. */
const HERO_INTRO_EASING = (t: number) =>
  t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

/** Punto focal de la imagen del héroe (55 % de su alto), como la referencia. */
const HERO_FOCAL = 0.55;

/** Retención del héroe al hacer scroll: fracción del alto del viewport. */
const HERO_HOLD = 0.3;

const BODY_STATES = [
  "is-load",
  "is-menu-open",
  "is-menu-show",
  "is-op-skip",
  "is-op-end",
  "is-scroll",
  "is-page-top",
];

/**
 * Réplica estática de windbreaker-anime.com.
 * El marcado y los estilos se extraen del sitio original y se aíslan bajo `.wb3`.
 */
type HomeHeroConfig = {
  youtubeId: string | null;
  hasVideoFile: boolean;
  videoFileUrl?: string;
  bannerHref: string;
  slides?: string[];
  bannerUrl?: string;
};

function siteMediaUrl(
  key: SiteMediaKey,
  version?: string,
  width?: number,
): string {
  /* Las imágenes nuevas viven en Cloudinary y llegan como URL directa; las antiguas
     (o las que no existen) siguen usando la ruta de compatibilidad. */
  if (
    version &&
    (version.startsWith("https://") ||
      version.startsWith("http://") ||
      version.startsWith("/"))
  ) {
    return cloudinaryImageUrl(version, width);
  }
  return `/api/site-media/${key}${
    version ? `?v=${encodeURIComponent(version)}` : ""
  }`;
}

function applySectionBackground(
  element: Element | null,
  color: string,
  image: string | null,
) {
  if (!(element instanceof HTMLElement)) return;
  element.style.backgroundColor = color || "";
  element.style.backgroundImage = image ? `url("${image}")` : "";
  element.style.backgroundSize = image ? "cover" : "";
  element.style.backgroundPosition = image ? "center" : "";
  element.style.backgroundRepeat = image ? "no-repeat" : "";
}

export function WindbreakerClone({
  news = [],
  videos = [],
  books = [],
  hero = { youtubeId: null, hasVideoFile: false, bannerHref: "" },
  settings = siteSettingsDefaults,
  mediaVersions = {},
}: {
  news?: NewsBannerPublic[];
  videos?: ExclusiveVideoPublic[];
  books?: BookPublic[];
  hero?: HomeHeroConfig;
  settings?: SiteSettings;
  mediaVersions?: SiteMediaVersions;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const lenisRef = useSmoothScroll();
  const { lang, setLang } = useLang();
  const [landsideSlot, setLandsideSlot] = useState<HTMLElement | null>(null);
  const [aboutSlot, setAboutSlot] = useState<HTMLElement | null>(null);

  const menuImages = useMemo(
    () =>
      siteMediaKeys.menu.map((key) =>
        siteMediaUrl(key, mediaVersions[key], 1200),
      ),
    [mediaVersions],
  );
  const aboutImages = useMemo(
    () =>
      siteMediaKeys.about
        .filter((key) => Boolean(mediaVersions[key]))
        .map((key) => siteMediaUrl(key, mediaVersions[key], 900)),
    [mediaVersions],
  );
  const aboutBackground = mediaVersions["bg-about"]
    ? siteMediaUrl("bg-about", mediaVersions["bg-about"], 1600)
    : null;
  const backgrounds = useMemo(
    () => ({
      novedades: mediaVersions["bg-novedades"]
        ? siteMediaUrl("bg-novedades", mediaVersions["bg-novedades"], 1600)
        : null,
      videos: mediaVersions["bg-videos"]
        ? siteMediaUrl("bg-videos", mediaVersions["bg-videos"], 1600)
        : null,
      libros: mediaVersions["bg-libros"]
        ? siteMediaUrl("bg-libros", mediaVersions["bg-libros"], 1600)
        : null,
    }),
    [mediaVersions],
  );

  /* Sin logo subido se usa directo el asset de respaldo: así no se descarga
     dos veces la misma imagen al pasar por /api/site-media. */
  const brandLogoUrl = mediaVersions[siteMediaKeys.logos.letters]
    ? siteMediaUrl(
        siteMediaKeys.logos.letters,
        mediaVersions[siteMediaKeys.logos.letters],
        600,
      )
    : "/media/logo-alternative/logo-gris.png";
  const roundLogoUrl = mediaVersions[siteMediaKeys.logos.round]
    ? siteMediaUrl(
        siteMediaKeys.logos.round,
        mediaVersions[siteMediaKeys.logos.round],
        400,
      )
    : "/media/marca/logo.png?v=20261213";

  const homeMarkup = useMemo(
    () =>
      buildWindbreakerMarkup(WINDBREAKER_HTML, {
        news,
        videos,
        hero: { slides: hero.slides, bannerUrl: hero.bannerUrl },
        tagline: settings.heroTagline,
        anchors: settings.sectionAnchors,
      }),
    [news, videos, hero, settings.heroTagline, settings.sectionAnchors],
  );

  /* La sección Landside es un componente React dentro del marcado del clon. */
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLandsideSlot(document.getElementById("wb3-landside-slot"));
    setAboutSlot(document.getElementById("wb3-about-slot"));
  }, []);

  /* Anclas que llegan desde otra página (por ejemplo, el menú de una ficha).
     Next cambia de ruta sin hacer el scroll nativo del hash; se resuelve acá
     cuando las secciones ya están montadas. */
  const lastHashScroll = useRef<string | null>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const scrollToHash = () => {
      const raw = window.location.hash;
      if (!raw || lastHashScroll.current === raw) return;
      let id = raw.slice(1);
      try {
        id = decodeURIComponent(id);
      } catch {
        /* Hash mal formado: se ignora. */
        return;
      }
      let target = id === "top" ? root : document.getElementById(id);
      if (!target && id !== "top") {
        /* Si la sección se renombró desde el panel, los links viejos
           (#libros, #novedades…) siguen llegando al lugar correcto. */
        const mapped = resolveLegacyHomeAnchor(
          id,
          settings.sectionAnchors,
          siteSettingsDefaults.sectionAnchors,
        );
        if (mapped) target = document.getElementById(mapped);
      }
      if (!target || !root.contains(target)) return;
      lastHashScroll.current = raw;
      window.setTimeout(() => {
        if (lenisRef.current) {
          /* Las secciones React se montan después del HTML estático; hay que
             recalcular el límite de Lenis antes de saltar al ancla. */
          lenisRef.current.resize();
          lenisRef.current.scrollTo(target, { duration: 1.2, force: true });
        } else {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }, 160);
    };

    scrollToHash();
    window.addEventListener("hashchange", scrollToHash);
    return () => window.removeEventListener("hashchange", scrollToHash);
  }, [lenisRef, landsideSlot, aboutSlot, settings.sectionAnchors]);

  /* Ids de las secciones estáticas según las anclas editables del panel. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const news = root.querySelector<HTMLElement>(".wb3-news");
    if (news) news.id = settings.sectionAnchors.news;
    const videos = root.querySelector<HTMLElement>(".wb3-videos");
    if (videos) videos.id = settings.sectionAnchors.videos;
  }, [settings.sectionAnchors]);

  /* Fondo blanco del documento: Safari tiñe la barra superior con él. */
  useLayoutEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const previous = {
      html: html.style.backgroundColor,
      body: body.style.backgroundColor,
    };
    html.style.backgroundColor = "#ffffff";
    body.style.backgroundColor = "#ffffff";

    return () => {
      html.style.backgroundColor = previous.html;
      body.style.backgroundColor = previous.body;
    };
  }, []);

  /* Sonido de pulsación en botones y enlaces (igual que recent.design). */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest("button, a, [role='button']")) return;
      // Las miniaturas del héroe tienen su propio sonido en su efecto.
      if (target.closest("[data-hero-thumb]")) return;
      playPressSound();
    };
    root.addEventListener("click", onClick);
    return () => root.removeEventListener("click", onClick);
  }, []);

  /* Reveals por scroll: equivalente a SCROLL_EFFECT_MODULE del original. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const targets = Array.from(root.querySelectorAll<HTMLElement>(".js-animation"));
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-active");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -20% 0px", threshold: 0 },
    );
    targets.forEach((target) => observer.observe(target));

    root.classList.add("is-load", "is-op-skip");

    const hero = Array.from(root.querySelectorAll<HTMLElement>(".js-hero-animation"));
    const heroTimer = window.setTimeout(() => {
      hero.forEach((target) => target.classList.add("is-active"));
    }, 60);

    return () => {
      observer.disconnect();
      window.clearTimeout(heroTimer);
    };
  }, []);

  /* Intro del héroe, igual que denkimokuroku.jp: la página arranca con la
     imagen alineada arriba y, tras la entrada, se desplaza hasta centrar su
     punto focal. Solo en escritorio, con movimiento permitido y sin hash. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia("(max-width: 1100px)").matches) return;
    if (window.location.hash) return;

    const frame = root.querySelector<HTMLElement>(".wb3-hero-slides");
    const image = root.querySelector<HTMLImageElement>(".wb3-hero-slide.is-active");
    if (!frame || !image) return;

    let cancelled = false;

    const scrollToHero = () => {
      if (cancelled) return;
      /* Si la persona ya se movió (o recargó a media página), no secuestrar. */
      if (window.scrollY > 4) return;

      const rect = frame.getBoundingClientRect();
      if (rect.height <= window.innerHeight) return;

      const top = rect.top + window.scrollY;
      const focal = top + rect.height * HERO_FOCAL;
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      const target = Math.min(
        Math.max(0, focal - window.innerHeight / 2),
        Math.max(0, maxScroll),
      );
      if (target <= 0) return;

      const lenis = lenisRef.current;
      if (lenis) {
        lenis.scrollTo(target, {
          duration: 1.2,
          easing: HERO_INTRO_EASING,
          force: true,
        });
      } else {
        window.scrollTo({ top: target, behavior: "smooth" });
      }
    };

    let timer = 0;
    const schedule = () => {
      timer = window.setTimeout(scrollToHero, 1500);
    };

    if (image.complete) schedule();
    else image.addEventListener("load", schedule, { once: true });

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      image.removeEventListener("load", schedule);
    };
  }, [lenisRef]);

  /* Retención del héroe: tras el intro, la imagen se queda quieta mientras la
     página avanza un tramo corto y después vuelve a fluir con el scroll. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (window.matchMedia("(max-width: 1100px)").matches) return;

    const hero = root.querySelector<HTMLElement>(".p-header-kv");
    const heroFrame = root.querySelector<HTMLElement>(".wb3-hero-slides");
    const thumbs = root.querySelector<HTMLElement>(".p-kv__image-pagination");
    if (!hero || !heroFrame) return;

    let frame = 0;

    const update = () => {
      frame = 0;
      const rect = hero.getBoundingClientRect();
      if (rect.height === 0) return;

      const top = rect.top + window.scrollY;
      const anchor = Math.max(
        0,
        top + rect.height * HERO_FOCAL - window.innerHeight / 2,
      );
      const hold = Math.round(window.innerHeight * HERO_HOLD);
      const shift = Math.min(Math.max(window.scrollY - anchor, 0), hold);

      const layer = shift > 0 ? `translate3d(0, ${shift}px, 0)` : "";
      heroFrame.style.transform = layer;
      heroFrame.style.willChange = shift > 0 ? "transform" : "";

      /* Las miniaturas se quedan clavadas arriba a la derecha del viewport
         durante el intro y la retención; después sueltan y se van con la página. */
      if (thumbs) {
        const pinned = Math.min(window.scrollY, anchor + hold);
        thumbs.style.transform =
          pinned > 0 ? `translate3d(0, ${pinned}px, 0)` : "";
        thumbs.style.willChange = pinned > 0 ? "transform" : "";
      }
    };

    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
      heroFrame.style.transform = "";
      heroFrame.style.willChange = "";
      if (thumbs) {
        thumbs.style.transform = "";
        thumbs.style.willChange = "";
      }
    };
  }, []);

  /* Miniaturas del héroe: cambian la imagen de fondo con fundido. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const slides = Array.from(
      root.querySelectorAll<HTMLElement>(".wb3-hero-slide"),
    );
    const thumbs = Array.from(
      root.querySelectorAll<HTMLElement>("[data-hero-thumb]"),
    );
    if (slides.length < 2 || thumbs.length !== slides.length) return;

    let index = 0;
    let timer = 0;

    const show = (next: number) => {
      index = next;
      slides.forEach((slide, i) =>
        slide.classList.toggle("is-active", i === next),
      );
      thumbs.forEach((thumb, i) => {
        thumb
          .closest(".p-kv__image-pagination-list-item")
          ?.classList.toggle("is-active", i === next);
      });
    };

    const start = () => {
      window.clearInterval(timer);
      timer = window.setInterval(
        () => show((index + 1) % slides.length),
        5200,
      );
    };

    const onClick = (event: MouseEvent) => {
      const thumb = (event.target as HTMLElement).closest<HTMLElement>(
        "[data-hero-thumb]",
      );
      if (!thumb) return;
      const next = Number(thumb.dataset.heroThumb);
      if (!Number.isInteger(next) || next >= slides.length) return;
      playPressSound();
      show(next);
      start();
    };

    root.addEventListener("click", onClick);
    start();

    return () => {
      root.removeEventListener("click", onClick);
      window.clearInterval(timer);
    };
  }, []);

  /* Selector de idioma: cambia el idioma global del sitio. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const onClick = (event: MouseEvent) => {
      const button = (event.target as HTMLElement).closest<HTMLElement>(
        "[data-lang]",
      );
      if (!button) return;
      const next = button.dataset.lang;
      if (next === "en" || next === "es") setLang(next);
    };

    root.addEventListener("click", onClick);
    return () => root.removeEventListener("click", onClick);
  }, [setLang]);

  /* Traduce el marcado estático del clon y marca el botón activo. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    /* Solo el HTML estático: el footer y Landside son React y se traducen
       con sus propios hooks. */
    const staticMarkup = root.querySelector<HTMLElement>(".wb3__page");
    if (staticMarkup) applyMarkupTranslations(staticMarkup, lang);

    root.querySelectorAll<HTMLElement>("[data-lang]").forEach((item) => {
      const active = item.dataset.lang === lang;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", String(active));
    });
  }, [lang]);

  /* Menú principal: textos editables y destinos fijos a cada sección. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const list = root.querySelector<HTMLUListElement>(".l-nav_page__list");
    if (!list) return;

    const items = siteMenuLinks(
      settings.menu,
      lang,
      settings.whatsappPhone,
      settings.sectionAnchors,
    ).map((item) => {
      const li = document.createElement("li");
      li.className = "l-nav_page__list-item js-nav_item";

      const link = document.createElement("a");
      link.className = "l-nav_page__link js-menu-close";
      link.href = item.href;
      if (item.anchor) link.dataset.anchor = item.anchor;
      if (item.external) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      }

      const text = document.createElement("div");
      text.className = "l-nav_page__link-text";
      text.textContent = item.label;
      link.append(text);
      li.append(link);
      return li;
    });

    list.replaceChildren(...items);
  }, [settings.menu, settings.whatsappPhone, settings.sectionAnchors, lang]);

  /* Botones negros del header: texto, enlace, idioma y visibilidad desde
     el panel. El tercero puede apuntar a otra sección o a una URL externa. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const links = Array.from(
      root.querySelectorAll<HTMLAnchorElement>(
        ".p-header-bnr--type_01 .p-header-bnr__link",
      ),
    );
    const buttons = [
      settings.headerButtons.instagram,
      settings.headerButtons.tiktok,
      settings.headerButtons.books,
    ];

    buttons.forEach((button, index) => {
      const link = links[index];
      if (!link) return;
      const wrapper = link.closest<HTMLElement>(".p-header-list_bnr");
      if (wrapper) wrapper.style.display = button.enabled ? "" : "none";

      const text = link.querySelector<HTMLElement>(".p-header-bnr__text");
      if (text) {
        text.textContent =
          lang === "en" ? button.labelEn || button.label : button.label;
      }

      const href = applyHomeAnchors(
        button.href,
        settings.sectionAnchors,
        siteSettingsDefaults.sectionAnchors,
      );
      if (!href) return;
      link.href = href;
      const external = /^https?:\/\//i.test(href);
      if (external) {
        link.target = "_blank";
        link.rel = "noopener noreferrer";
      } else {
        link.removeAttribute("target");
        link.removeAttribute("rel");
      }
    });
  }, [settings.headerButtons, settings.sectionAnchors, lang]);

  /* Configuraciones: barra del menú, títulos y fondos de sección. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const menuButton = root.querySelector<HTMLElement>(".js-menu");
    if (menuButton) menuButton.style.backgroundColor = settings.menuBarColor;

    const isEn = lang === "en";
    const tagline = root.querySelector<HTMLElement>("[data-wb3-tagline]");
    if (tagline) {
      const text = (
        isEn
          ? settings.heroTaglineEn || settings.heroTagline
          : settings.heroTagline
      ).trim();
      tagline.textContent = text;
      tagline.classList.toggle("is-empty", !text);
      if (text) tagline.removeAttribute("aria-hidden");
      else tagline.setAttribute("aria-hidden", "true");
    }
    const videosTitle = isEn
      ? settings.videos.titleEn
      : settings.videos.title;
    const videosSubtitle = isEn
      ? settings.videos.subtitleEn
      : settings.videos.subtitle;
    const videosHighlight = isEn
      ? settings.videos.highlightEn
      : settings.videos.highlight;
    const videosCtaLabel = isEn
      ? settings.videos.ctaLabelEn
      : settings.videos.ctaLabel;

    setLetterTitle(
      root.querySelector(".wb3-news__title"),
      isEn ? settings.novedades.titleEn : settings.novedades.title,
    );
    setLetterTitle(
      root.querySelector(".p-top_staff-title__inner"),
      videosTitle,
    );

    const subtitle = root.querySelector(".wb3-videos__subtitle");
    if (subtitle) {
      const nodes: Node[] = [];
      if (videosSubtitle) {
        nodes.push(document.createTextNode(`${videosSubtitle} `));
      }
      if (videosHighlight) {
        const highlight = document.createElement("span");
        highlight.className = "wb3-videos__highlight";
        highlight.textContent = videosHighlight;
        nodes.push(highlight);
      }
      subtitle.replaceChildren(...nodes);
    }

    const cta = root.querySelector<HTMLAnchorElement>(".wb3-videos__more");
    if (cta) {
      const label = cta.querySelector("span");
      if (label) label.textContent = videosCtaLabel;
      if (settings.videos.ctaHref) cta.href = settings.videos.ctaHref;
      cta.style.display = settings.videos.ctaHref ? "" : "none";
    }

    applySectionBackground(
      root.querySelector(".wb3-news"),
      settings.novedades.background,
      backgrounds.novedades,
    );
    applySectionBackground(
      root.querySelector(".wb3-videos"),
      settings.videos.background,
      backgrounds.videos,
    );
    applySectionBackground(
      root.querySelector(".wb3-ls"),
      settings.libros.background,
      backgrounds.libros,
    );

    /* Colores de títulos y textos: si no hay color manual, se elige el
       contraste automático del fondo para que nunca queden invisibles. */
    const newsTitleColor =
      settings.novedades.titleColor ||
      autoTextColor(settings.novedades.background, {
        hasImage: Boolean(backgrounds.novedades),
        fallbackBackground: "#ffffff",
        dark: "#f5f5f7",
        light: "#000000",
      });
    const newsTitle = root.querySelector<HTMLElement>(".wb3-news__title");
    if (newsTitle) newsTitle.style.color = newsTitleColor;

    const videosTextColor =
      settings.videos.textColor ||
      autoTextColor(settings.videos.background, {
        hasImage: Boolean(backgrounds.videos),
        fallbackBackground: "#2b2b2f",
        dark: "#ffffff",
        light: "#101114",
      });
    const videosTitleColor =
      settings.videos.titleColor ||
      autoTextColor(settings.videos.background, {
        hasImage: Boolean(backgrounds.videos),
        fallbackBackground: "#2b2b2f",
        dark: "#ffffff",
        light: "#101114",
      });
    const videosSection = root.querySelector<HTMLElement>(".wb3-videos");
    if (videosSection) videosSection.style.color = videosTextColor;
    const videosTitleElement = root.querySelector<HTMLElement>(
      ".wb3-videos .p-top_staff-title",
    );
    if (videosTitleElement) videosTitleElement.style.color = videosTitleColor;
    const videosSubtitleElement = root.querySelector<HTMLElement>(
      ".wb3-videos__subtitle",
    );
    if (videosSubtitleElement) {
      videosSubtitleElement.style.color = videosTextColor;
    }

    const librosTitleColor =
      settings.libros.titleColor ||
      autoTextColor(settings.libros.background, {
        hasImage: Boolean(backgrounds.libros),
        fallbackBackground: "#1e1e22",
        dark: "#ffffff",
        light: "#101114",
      });
    const librosTextColor =
      settings.libros.textColor ||
      autoTextColor(settings.libros.background, {
        hasImage: Boolean(backgrounds.libros),
        fallbackBackground: "#1e1e22",
        dark: "rgba(255, 255, 255, 0.72)",
        light: "#3f444b",
      });
    const librosTitle = root.querySelector<HTMLElement>(
      ".wb3-ls__intro-title",
    );
    if (librosTitle) librosTitle.style.color = librosTitleColor;
    const librosText = root.querySelector<HTMLElement>(".wb3-ls__intro-text");
    if (librosText) librosText.style.color = librosTextColor;
  }, [settings, backgrounds, landsideSlot, lang]);

  /* Los títulos por letras cortan solo entre palabras. Si una palabra no
     entra, se achica el título entero. Se recalcula al redimensionar. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const refit = () => {
      root
        .querySelectorAll<HTMLElement>(
          ".p-top_staff-title__inner, .wb3-news__title",
        )
        .forEach(fitLetterTitle);
    };

    refit();
    window.addEventListener("resize", refit);
    document.fonts?.ready.then(refit).catch(() => {});

    return () => window.removeEventListener("resize", refit);
  }, [settings, lang]);

  /* Logos editables del hero: letras GRAYBY y emblema redondo. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    root
      .querySelectorAll<HTMLImageElement>("[data-wb3-brand]")
      .forEach((image) => {
        if (image.getAttribute("src") !== brandLogoUrl) {
          image.src = brandLogoUrl;
        }
      });

    const round = root.querySelector<HTMLImageElement>(".wb3-round-logo");
    if (round && round.getAttribute("src") !== roundLogoUrl) {
      round.src = roundLogoUrl;
    }
  }, [brandLogoUrl, roundLogoUrl]);

  /* Banner bajo Libros: si hay enlace configurado, el clic navega;
     si está vacío, sigue abriendo la imagen en grande. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const link = root.querySelector<HTMLElement>(
      ".p-header-bnr--type_modal .p-header-bnr__link",
    );
    if (!link) return;

    const href = (hero?.bannerHref ?? "").trim();
    if (href) {
      link.setAttribute("data-banner-href", href);
    } else {
      link.removeAttribute("data-banner-href");
    }
  }, [hero?.bannerHref]);

  /* Sliders del original: KV y fichas de personaje. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const instances: Swiper[] = [];
    const kv = root.querySelector<HTMLElement>(".js-kv-slide");
    const kvPagination = root.querySelector<HTMLElement>(".js-kv-slide-pagination");
    const kvSlides = kv?.querySelectorAll(".swiper-slide").length ?? 0;

    if (kv && kvSlides > 1) {
      instances.push(
        new Swiper(kv, {
          modules: [EffectFade, Pagination],
          speed: 800,
          slidesPerView: "auto",
          centeredSlides: true,
          loop: true,
          loopAdditionalSlides: 1,
          effect: "fade",
          fadeEffect: { crossFade: true },
          pagination: kvPagination
            ? {
                el: kvPagination,
                clickable: true,
                renderBullet: (index: number) => {
                  const num = String(index + 1).padStart(2, "0");
                  return `<li class="p-kv__image-pagination-list-item"><img src="/assets/teaser/img/top/kv_thumb_${num}.jpg" alt=""></li>`;
                },
              }
            : undefined,
        }),
      );
    }

    const thumbEl = root.querySelector<HTMLElement>(".p-top_chara-pagination");
    const charaMain = root.querySelector<HTMLElement>(".p-top_chara-layout__main");

    if (thumbEl && charaMain) {
      const thumbs = new Swiper(thumbEl, {
        modules: [Thumbs],
        speed: 500,
        loop: false,
        slidesPerView: 6,
        spaceBetween: 5,
        slideActiveClass: "is-active",
        slidePrevClass: "is-prev",
        slideNextClass: "is-next",
      });
      instances.push(thumbs);
      instances.push(
        new Swiper(charaMain, {
          modules: [EffectFade, Thumbs],
          speed: 0,
          rewind: true,
          slidesPerView: 1,
          centeredSlides: true,
          effect: "fade",
          fadeEffect: { crossFade: true },
          slideActiveClass: "is-active",
          slidePrevClass: "is-prev",
          slideNextClass: "is-next",
          thumbs: { swiper: thumbs, slideThumbActiveClass: "is-current" },
          allowTouchMove: false,
          autoHeight: true,
        }),
      );
    }

    return () => {
      instances.forEach((instance) => instance.destroy(true, false));
    };
  }, []);

  /* Menú, pestañas de temporada, anclas y modales. */
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    let closeTimer = 0;
    let previousOverflow = "";
    let previousFocus: HTMLElement | null = null;

    const menuButton = root.querySelector<HTMLElement>(".js-menu");
    const nav = root.querySelector<HTMLElement>(".l-nav");
    if (nav) nav.id = nav.id || "wb3-menu";
    if (menuButton) {
      menuButton.setAttribute("aria-controls", "wb3-menu");
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.setAttribute("aria-label", "Abrir menú");
    }

    const openMenu = () => {
      window.clearTimeout(closeTimer);
      previousFocus =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
      const chara = root.querySelector(".l-nav__bg-chara");
      chara?.setAttribute("data-chara", String(1 + Math.floor(Math.random() * 6)));
      if (chara instanceof HTMLElement) {
        const image =
          menuImages.length > 0
            ? menuImages[Math.floor(Math.random() * menuImages.length)]
            : "";
        chara.style.backgroundImage = image ? `url("${image}")` : "";
      }
      root.classList.add("is-menu-show");
      menuButton?.setAttribute("aria-expanded", "true");
      menuButton?.setAttribute("aria-label", "Cerrar menú");
      window.requestAnimationFrame(() => {
        root.classList.add("is-menu-open");
        window.requestAnimationFrame(() => {
          nav?.querySelector<HTMLElement>(".l-nav_page__link")?.focus();
        });
      });
      previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      lenisRef.current?.stop();
    };

    const closeMenu = (restoreFocus = false) => {
      root.classList.remove("is-menu-open");
      menuButton?.setAttribute("aria-expanded", "false");
      menuButton?.setAttribute("aria-label", "Abrir menú");
      closeTimer = window.setTimeout(() => {
        root.classList.remove("is-menu-show");
        document.body.style.overflow = previousOverflow;
        lenisRef.current?.start();
        if (restoreFocus) {
          (previousFocus ?? menuButton)?.focus({ preventScroll: true });
        }
      }, 850);
    };

    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      const clickedMenuButton = target.closest(".js-menu");
      if (clickedMenuButton) {
        if (root.classList.contains("is-menu-open")) closeMenu(true);
        else openMenu();
        return;
      }

      if (target.closest(".js-menu-close")) closeMenu(true);

      const vcNext = target.closest<HTMLElement>("[data-vc-next]");
      const vcPrev = target.closest<HTMLElement>("[data-vc-prev]");
      if (vcNext || vcPrev) {
        const carousel = root.querySelector<HTMLElement>(".wb3-vc");
        if (!carousel) return;
        const posters = JSON.parse(carousel.dataset.posters ?? "[]") as string[];
        if (posters.length < 2) return;
        const current = Number(carousel.dataset.index ?? "0");
        const next =
          (current + (vcNext ? 1 : -1) + posters.length) % posters.length;
        carousel.dataset.index = String(next);

        const modals = JSON.parse(
          carousel.dataset.modals ?? "[]",
        ) as string[];
        syncExclusiveVideoPlay(carousel, modals[next]);

        const center = carousel.querySelector<HTMLImageElement>("[data-vc-img]");
        const previous = carousel.querySelector<HTMLImageElement>(
          "[data-vc-prev-img]",
        );
        const following = carousel.querySelector<HTMLImageElement>(
          "[data-vc-next-img]",
        );
        const previous2 = carousel.querySelector<HTMLImageElement>(
          "[data-vc-prev2-img]",
        );
        const following2 = carousel.querySelector<HTMLImageElement>(
          "[data-vc-next2-img]",
        );
        if (center) center.src = posters[next] ?? "";
        if (previous) {
          previous.src =
            posters[(next - 1 + posters.length) % posters.length] ?? "";
        }
        if (following) {
          following.src =
            posters[(next + 1) % posters.length] ?? "";
        }
        if (previous2) {
          previous2.src =
            posters[(next - 2 + posters.length * 2) % posters.length] ?? "";
        }
        if (following2) {
          following2.src = posters[(next + 2) % posters.length] ?? "";
        }
        return;
      }

      const newsNext = target.closest<HTMLElement>("[data-news-next]");
      const newsPrev = target.closest<HTMLElement>("[data-news-prev]");
      if (newsNext || newsPrev) {
        const track = root.querySelector<HTMLElement>(".wb3-news__track");
        const total = track?.children.length ?? 0;
        if (!track || total < 2) return;

        if (window.matchMedia("(min-width: 900px)").matches) {
          /* Con los 3 visibles, las flechas rotan el orden de los banners. */
          track.classList.add("is-swapping");
          window.setTimeout(() => {
            if (newsNext) {
              const first = track.firstElementChild;
              if (first) track.append(first);
            } else {
              const last = track.lastElementChild;
              if (last) track.prepend(last);
            }
            track.style.transform = "";
            track.classList.remove("is-swapping");
          }, 200);
        } else {
          const current = Number(track.dataset.index ?? "0");
          const nextIndex = (current + (newsNext ? 1 : -1) + total) % total;
          track.dataset.index = String(nextIndex);
          track.style.transform = `translateX(calc(-${nextIndex * 100}% - ${nextIndex * 24}px))`;
        }
        return;
      }

      const episodeTab = target.closest<HTMLElement>(".season-no_item_ep");
      if (episodeTab) {
        root.querySelectorAll(".season-no_item_ep").forEach((tab) => tab.classList.remove("current"));
        root.querySelectorAll(".p-top_episode_list").forEach((list) => list.classList.remove("current"));
        episodeTab.classList.add("current");
        const hash = episodeTab.dataset.hash;
        root
          .querySelector(`.p-top_episode_list[data-hash="${hash}"]`)
          ?.classList.add("current");
        return;
      }

      const musicTab = target.closest<HTMLElement>(".season-no_item");
      if (musicTab) {
        root.querySelectorAll(".season-no_item").forEach((tab) => tab.classList.remove("current"));
        root.querySelectorAll(".p-top_music_content__list").forEach((list) => list.classList.remove("current"));
        musicTab.classList.add("current");
        const hash = musicTab.dataset.hash;
        root
          .querySelector(`.p-top_music_content__list[data-hash="${hash}"]`)
          ?.classList.add("current");
        return;
      }

      const anchor = target.closest<HTMLElement>("[data-anchor]");
      if (anchor) {
        event.preventDefault();
        const value = anchor.dataset.anchor;
        const section =
          !value || value === "top" || value === "pagetop"
            ? root
            : root.querySelector<HTMLElement>(value);
        const target = section ?? root;
        if (lenisRef.current) {
          lenisRef.current.scrollTo(target, { duration: 1.2, force: true });
        } else {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        closeMenu(true);
        return;
      }

      const bannerLink = target.closest<HTMLElement>("[data-banner-href]");
      if (bannerLink) {
        const href = bannerLink.dataset.bannerHref ?? "";
        event.preventDefault();
        if (!href) return;
        if (/^https?:\/\//i.test(href)) {
          window.open(href, "_blank", "noopener,noreferrer");
        } else {
          window.location.assign(href);
        }
        return;
      }

      const modalTrigger = target.closest<HTMLElement>("[data-modal]");
      if (modalTrigger) {
        event.preventDefault();
        openModal(root, modalTrigger.dataset.modal ?? "", lenisRef.current);
      }
    };

    root.addEventListener("click", onClick);

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMenu(true);
        const modal = root.querySelector(".wb3-modal");
        if (modal) {
          modal.remove();
          lenisRef.current?.start();
          setVideoModalOpen(false);
        }
      }

      if (event.key !== "Tab" || !root.classList.contains("is-menu-open")) {
        return;
      }

      const focusables = nav
        ? Array.from(
            nav.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((element) => element.offsetParent !== null)
        : [];
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);

    return () => {
      root.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(closeTimer);
      document.body.style.overflow = previousOverflow;
      setVideoModalOpen(false);
      root.classList.remove(
        ...BODY_STATES.filter((state) => state !== "is-load"),
      );
    };
  }, [lenisRef, menuImages]);

  return (
    <div ref={rootRef} className="wb3 is-load is-op-skip">
      <div
        className="wb3__page"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: homeMarkup }}
      />
      <WindbreakerHeroVideo config={hero} />
      {landsideSlot ? (
        createPortal(
          <LandsideSection
            initialBooks={books}
            anchor={settings.sectionAnchors.books}
            introTitle={
              lang === "en" ? settings.libros.titleEn : settings.libros.title
            }
          />,
          landsideSlot,
        )
      ) : null}
      {aboutSlot ? (
        createPortal(
          <AboutSection
            key={lang}
            settings={settings.about}
            images={aboutImages}
            backgroundImage={aboutBackground}
            anchor={settings.sectionAnchors.about}
          />,
          aboutSlot,
        )
      ) : null}
      <Diseno3Footer
        variant="split"
        brandLogoUrl={brandLogoUrl}
        footerBanner1Url={mediaVersions["footer-1"]}
        footerBanner2Url={mediaVersions["footer-2"]}
        social={settings.social}
        anchors={settings.sectionAnchors}
      />
    </div>
  );
}

function openModal(root: HTMLElement, value: string, lenis: Lenis | null) {
  setVideoModalOpen(false);
  root.querySelector(".wb3-modal")?.remove();
  const separator = value.indexOf(":");
  const kind = separator >= 0 ? value.slice(0, separator) : value;
  const rest = separator >= 0 ? value.slice(separator + 1) : "";
  let source = rest;
  let start: string | undefined;
  let duration: string | undefined;
  /* Solo YouTube usa el formato `youtube:ID:inicio:duración`; el resto
     (vídeo o imagen) puede ser una URL con `https://`. */
  if (kind === "youtube") {
    [source = "", start, duration] = rest.split(":");
  }
  if (!source) return;

  const overlay = document.createElement("div");
  overlay.className = "wb3-modal";
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-modal", "true");
  overlay.setAttribute("data-lenis-prevent", "");

  const close = () => {
    overlay.remove();
    lenis?.start();
    setVideoModalOpen(false);
  };

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "wb3-modal__close";
  closeButton.setAttribute(
    "aria-label",
    document.documentElement.lang === "en" ? "Close" : "Cerrar",
  );
  /* SVG en vez del glifo "×": el texto tenía bearing distinto arriba/abajo
     y no quedaba ópticamente centrado en el círculo. */
  closeButton.innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>';
  closeButton.addEventListener("click", close);

  const body = document.createElement("div");
  body.className = "wb3-modal__body";

  /* El marco ajusta su tamaño al vídeo/imagen; la X va en la esquina
     superior derecha de la pantalla, como en un lightbox clásico. */
  const frame = document.createElement("div");
  frame.className = "wb3-modal__frame";
  body.append(frame);

  if (kind === "youtube") {
    const iframe = document.createElement("iframe");
    const params = new URLSearchParams({ autoplay: "1", rel: "0" });
    const startSeconds = Number(start);
    const durationSeconds = Number(duration);
    if (Number.isFinite(startSeconds) && startSeconds > 0) {
      params.set("start", String(startSeconds));
      if (Number.isFinite(durationSeconds) && durationSeconds > 0) {
        params.set("end", String(startSeconds + durationSeconds));
      }
    }
    iframe.src = `https://www.youtube.com/embed/${source}?${params.toString()}`;
    iframe.allow =
      "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture";
    iframe.allowFullscreen = true;
    iframe.title = "GRAYBY";
    frame.append(iframe);
  } else if (kind === "tiktok") {
    const iframe = document.createElement("iframe");
    const params = new URLSearchParams({
      autoplay: "1",
      loop: "1",
      rel: "0",
      controls: "1",
      progress_bar: "1",
      play_button: "1",
      volume_control: "1",
      fullscreen_button: "1",
      native_context_menu: "0",
      closed_caption: "1",
    });
    iframe.src = `https://www.tiktok.com/player/v1/${encodeURIComponent(source)}?${params.toString()}`;
    iframe.allow =
      "autoplay; encrypted-media; picture-in-picture; fullscreen";
    iframe.allowFullscreen = true;
    iframe.title = "TikTok";
    iframe.className = "wb3-modal__iframe--tiktok";
    frame.append(iframe);
  } else if (kind === "video") {
    const video = document.createElement("video");
    video.src = source;
    video.controls = true;
    video.autoplay = true;
    video.playsInline = true;
    video.className = "wb3-pv__modal-video";
    frame.append(video);
  } else {
    const image = document.createElement("img");
    image.src = source;
    image.alt = "GRAYBY";
    frame.append(image);
  }

  overlay.append(closeButton, body);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
  });
  root.append(overlay);
  lenis?.stop();
  setVideoModalOpen(
    kind === "youtube" || kind === "tiktok" || kind === "video",
  );
}
