/**
 * Configuraciones editables del sitio (panel → Configuraciones).
 *
 * Los textos viven en `site_settings.data`; las imágenes en `site_media`,
 * identificadas por claves estables. Todo tiene valores por defecto para que
 * el sitio siga funcionando antes de ejecutar el SQL o guardar cambios.
 *
 * Los textos editables tienen versión ES y EN para que el selector de idioma
 * cambie también los títulos de sección y la sección Sobre mí.
 */

import { site } from "@/config/site";
import {
  isSocialIconId,
  type SocialIconId,
} from "@/content/social-icons";

export type SectionAboutMode = "video" | "carousel";

/** Secciones fijas del menú: el enlace no cambia, solo el texto visible. */
export const siteMenuItemIds = [
  "home",
  "news",
  "videos",
  "books",
  "about",
  "resources",
  "contact",
] as const;

export type SiteMenuItemId = (typeof siteMenuItemIds)[number];

export type SiteMenuItem = {
  label: string;
  labelEn: string;
};

export type SiteMenuSettings = Record<SiteMenuItemId, SiteMenuItem>;

/** Botones negros del header de la home. */
export type SiteHeaderButtonId = "instagram" | "tiktok" | "books";

export type SiteHeaderButton = {
  label: string;
  labelEn: string;
  /** URL externa, ruta interna o ancla (#seccion). */
  href: string;
  enabled: boolean;
};

export type SiteHeaderButtons = Record<SiteHeaderButtonId, SiteHeaderButton>;

/** Nombres de sección que se muestran en el panel al editar el menú. */
export const siteMenuSectionNames: Record<SiteMenuItemId, string> = {
  home: "Inicio",
  news: "Novedades",
  videos: "Videos",
  books: "Libros",
  about: "Sobre mí",
  resources: "Recursos",
  contact: "WhatsApp / contacto",
};

export type SiteSocialId = "instagram" | "x" | "tiktok";

export type SiteSocialLink = {
  enabled: boolean;
  href: string;
};

/** Red social extra agregada desde el panel. */
export type SiteSocialCustomLink = {
  label: string;
  href: string;
  enabled: boolean;
  /** Vacío = detectar automáticamente por el enlace. */
  icon: SocialIconId | "";
};

export type SiteSocialSettings = Record<SiteSocialId, SiteSocialLink> & {
  custom: SiteSocialCustomLink[];
};

/** Notas al pie del slide 3 de la ficha de libro, por idioma. */
export type BookNotes = {
  es: string[];
  en: string[];
};

/** Secciones de la home con link directo editable desde el panel. */
export const homeSectionIds = ["news", "videos", "books", "about"] as const;

export type HomeSectionId = (typeof homeSectionIds)[number];

/** Ancla (sin `#`) de cada sección de la home. */
export type HomeSectionAnchors = Record<HomeSectionId, string>;

export const homeSectionNames: Record<HomeSectionId, string> = {
  news: "Novedades",
  videos: "Videos",
  books: "Libros",
  about: "Sobre mí",
};

export const homeSectionAnchorMax = 40;

/** Límites de los textos SEO editables y del texto bajo el logo. */
export const siteHeroTaglineMax = 300;
export const siteSeoTitleMax = 120;
export const siteSeoDescriptionMax = 320;

/** Títulos y descripciones que se muestran en Google y al compartir. */
export type SiteSeoSettings = {
  homeTitle: string;
  homeDescription: string;
  booksTitle: string;
  booksDescription: string;
  resourcesTitle: string;
  resourcesDescription: string;
};

export type SiteSettings = {
  /** Color de la barra fija del menú (la lengüeta de la derecha). */
  menuBarColor: string;
  /** Número de WhatsApp en formato internacional, solo dígitos. */
  whatsappPhone: string;
  /** Texto breve bajo el logo redondo de la portada (ES / EN). */
  heroTagline: string;
  heroTaglineEn: string;
  /** SEO editable de la portada y de las páginas de sección. */
  seo: SiteSeoSettings;
  /** Enlaces directos (`/#…) de las secciones de la home, editables. */
  sectionAnchors: HomeSectionAnchors;
  /** Textos visibles del menú, por sección fija. */
  menu: SiteMenuSettings;
  /** Texto, enlace y visibilidad de los botones del header. */
  headerButtons: SiteHeaderButtons;
  /** Texto editable del botón de compra. */
  shop: {
    buyLabel: string;
    buyLabelEn: string;
  };
  novedades: {
    title: string;
    titleEn: string;
    /** Color de fondo. Vacío = usar el estilo original. */
    background: string;
    /** Vacío = contraste automático según el fondo. */
    titleColor: string;
  };
  videos: {
    title: string;
    titleEn: string;
    subtitle: string;
    subtitleEn: string;
    highlight: string;
    highlightEn: string;
    ctaLabel: string;
    ctaLabelEn: string;
    ctaHref: string;
    background: string;
    titleColor: string;
    textColor: string;
  };
  libros: {
    title: string;
    titleEn: string;
    background: string;
    titleColor: string;
    textColor: string;
  };
  /** Notas al pie del slide 3, compartidas por todos los libros. */
  bookNotes: BookNotes;
  about: {
    mode: SectionAboutMode;
    eyebrow: string;
    eyebrowEn: string;
    title: string;
    titleEn: string;
    subtitle: string;
    subtitleEn: string;
    text: string;
    textEn: string;
    ctaLabel: string;
    ctaLabelEn: string;
    ctaHref: string;
    /** YouTube o URL directa a MP4/WebM. */
    videoUrl: string;
    /** Imagen de portada opcional para el modo vídeo. */
    posterUrl: string;
    background: string;
    titleColor: string;
    textColor: string;
  };
  footer: {
    banner1Href: string;
    banner2Href: string;
  };
  /** Redes del footer: link y visibilidad. */
  social: SiteSocialSettings;
};

export const siteSettingsDefaults: SiteSettings = {
  menuBarColor: "#1d1d1f",
  whatsappPhone: site.whatsappPhone,
  heroTagline: "",
  heroTaglineEn: "",
  seo: {
    homeTitle: "",
    homeDescription: "",
    booksTitle: "",
    booksDescription: "",
    resourcesTitle: "",
    resourcesDescription: "",
  },
  sectionAnchors: {
    news: "novedades",
    videos: "videos",
    books: "libros",
    about: "sobre-mi",
  },
  menu: {
    home: { label: "Inicio", labelEn: "Home" },
    news: { label: "Novedades", labelEn: "News" },
    videos: { label: "Videos", labelEn: "Videos" },
    books: { label: "Libros", labelEn: "Books" },
    about: { label: "Sobre mí", labelEn: "About me" },
    resources: { label: "Recursos", labelEn: "Resources" },
    contact: { label: "WhatsApp", labelEn: "WhatsApp" },
  },
  headerButtons: {
    instagram: {
      label: "OFICIAL INSTAGRAM",
      labelEn: "OFICIAL INSTAGRAM",
      href: site.links.instagram,
      enabled: true,
    },
    tiktok: {
      label: "OFICIAL TIK TOK",
      labelEn: "OFICIAL TIK TOK",
      href: site.links.tiktok,
      enabled: true,
    },
    books: {
      label: "LIBROS",
      labelEn: "BOOKS",
      href: "#libros",
      enabled: true,
    },
  },
  shop: {
    buyLabel: "Comprar libro completo",
    buyLabelEn: "Buy complete book",
  },
  novedades: {
    title: "NOVEDADES",
    titleEn: "NEWS",
    background: "",
    titleColor: "",
  },
  videos: {
    title: "VIDEOS EXCLUSIVOS",
    titleEn: "EXCLUSIVE VIDEOS",
    subtitle: "Contenido anticipado de",
    subtitleEn: "Early access content on",
    highlight: "TIKTOK",
    highlightEn: "TIKTOK",
    ctaLabel: "MAS",
    ctaLabelEn: "MORE",
    ctaHref: "https://www.tiktok.com/",
    background: "",
    titleColor: "",
    textColor: "",
  },
  libros: {
    title: "LIBROS",
    titleEn: "BOOKS",
    background: "",
    titleColor: "",
    textColor: "",
  },
  bookNotes: {
    es: [
      "Si tenés algún problema con la descarga del archivo después de la compra, contactame por redes sociales lo antes posible.",
      "Revisá la descripción del producto antes de comprar.",
      "Al ser un producto digital no se realizan reintegros ni devoluciones por ningún medio o plataforma de pago.",
    ],
    en: [
      "If you have any trouble downloading the file after purchase, contact me on social media as soon as possible.",
      "Check the product description before buying.",
      "As this is a digital product, no refunds or returns are offered through any payment method or platform.",
    ],
  },
  about: {
    mode: "video",
    eyebrow: "SOBRE MÍ",
    eyebrowEn: "ABOUT ME",
    title: "YOSHITAKA AMANO",
    titleEn: "YOSHITAKA AMANO",
    subtitle:
      "Entrá en un mundo donde los sueños se vuelven realidad, la fantasía toma forma y las líneas delicadas dan vida a personajes extraordinarios e historias atemporales.",
    subtitleEn:
      "Step into a world where dreams become reality, fantasy takes shape and delicate lines bring extraordinary characters and timeless stories to life",
    text: "",
    textEn: "",
    ctaLabel: "Ver más",
    ctaLabelEn: "See more",
    ctaHref: "https://www.youtube.com/",
    videoUrl: "https://youtu.be/PJEPhBL77lk",
    posterUrl: "",
    background: "",
    titleColor: "",
    textColor: "",
  },
  footer: {
    banner1Href: "",
    banner2Href: "",
  },
  social: {
    instagram: { enabled: true, href: site.links.instagram },
    x: { enabled: true, href: site.links.x },
    tiktok: { enabled: true, href: site.links.tiktok },
    custom: [],
  },
};

/** Banner del footer: proporción 3:1. */
export const footerBannerWidth = 1200;
export const footerBannerHeight = 400;
export const footerBannerRatio = "3:1";
export const footerBannerSize = "1200 × 400 px";

/** Claves de imágenes en `public.site_media`. */
export const siteMediaKeys = {
  favicon: "favicon",
  logos: {
    letters: "logo-letters",
    round: "logo-round",
  },
  menu: ["menu-1", "menu-2", "menu-3", "menu-4", "menu-5", "menu-6"],
  background: {
    novedades: "bg-novedades",
    videos: "bg-videos",
    libros: "bg-libros",
    about: "bg-about",
  },
  about: ["about-1", "about-2", "about-3", "about-4", "about-5", "about-6"],
  footer: ["footer-1", "footer-2"],
} as const;

export type SiteMediaKey =
  | typeof siteMediaKeys.favicon
  | (typeof siteMediaKeys.logos)[keyof typeof siteMediaKeys.logos]
  | (typeof siteMediaKeys.menu)[number]
  | (typeof siteMediaKeys.background)[keyof typeof siteMediaKeys.background]
  | (typeof siteMediaKeys.about)[number]
  | (typeof siteMediaKeys.footer)[number];

export type SiteMediaVersions = Partial<Record<SiteMediaKey, string>>;

/** Imágenes del footer ya resueltas (Cloudinary o respaldo directo). */
export type SiteFooterMedia = {
  brandLogoUrl: string;
  footerBanner1Url: string;
  footerBanner2Url: string;
};

/**
 * Respaldo directo del footer cuando una imagen no está cargada en la base.
 * Nunca apunta a /api/site-media: así las páginas internas no duplican
 * descargas ni dependen de la ruta de compatibilidad.
 */
export const footerMediaDefaults: SiteFooterMedia = {
  brandLogoUrl: "/media/logo-alternative/logo-gris.png",
  footerBanner1Url:
    "https://lds-img.finalfantasyxiv.com/h/m/3n6GaWJzqSFh4SknUACjViTxTo.jpg",
  footerBanner2Url:
    "https://lds-img.finalfantasyxiv.com/h/m/3n6GaWJzqSFh4SknUACjViTxTo.jpg",
};

export const siteMediaLabels: Record<SiteMediaKey, string> = {
  favicon: "Favicon",
  "logo-letters": "Logo GRAYBY (letras)",
  "logo-round": "Logo redondo",
  "menu-1": "Imagen de menú 1",
  "menu-2": "Imagen de menú 2",
  "menu-3": "Imagen de menú 3",
  "menu-4": "Imagen de menú 4",
  "menu-5": "Imagen de menú 5",
  "menu-6": "Imagen de menú 6",
  "bg-novedades": "Fondo de Novedades",
  "bg-videos": "Fondo de Videos exclusivos",
  "bg-libros": "Fondo de Libros",
  "bg-about": "Fondo de Sobre mí",
  "about-1": "Imagen del carrusel 1",
  "about-2": "Imagen del carrusel 2",
  "about-3": "Imagen del carrusel 3",
  "about-4": "Imagen del carrusel 4",
  "about-5": "Imagen del carrusel 5",
  "about-6": "Imagen del carrusel 6",
  "footer-1": "Banner del footer 1",
  "footer-2": "Banner del footer 2",
};

function text(value: unknown, fallback: string): string {
  return typeof value === "string" ? value : fallback;
}

/** Solo se guardan colores hex válidos; vacío = automático. */
function color(value: unknown): string {
  const raw = String(value ?? "").trim();
  return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw) ? raw : "";
}

/** wa.me trabaja con dígitos: acepta +, espacios, guiones y paréntesis. */
export function normalizeWhatsappPhone(value: unknown): string {
  return String(value ?? "")
    .replace(/\D/g, "")
    .slice(0, 15);
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/** Normaliza un ancla de sección: sin `#`, minúsculas, guiones y sin acentos. */
export function normalizeSectionAnchor(value: unknown): string {
  return String(value ?? "")
    .trim()
    .replace(/^#+/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, homeSectionAnchorMax)
    .replace(/-+$/g, "");
}

/** Mezcla las anclas guardadas con las de fábrica y evita duplicados. */
export function normalizeSectionAnchors(value: unknown): HomeSectionAnchors {
  const data = object(value);
  const defaults = siteSettingsDefaults.sectionAnchors;
  const result: HomeSectionAnchors = { ...defaults };
  const used = new Set<string>();
  for (const id of homeSectionIds) {
    const fallback = defaults[id];
    let next = normalizeSectionAnchor(data[id]) || fallback;
    if (used.has(next)) next = fallback;
    let suffix = 2;
    const base = next;
    while (used.has(next)) {
      const tail = `-${suffix}`;
      next = `${base.slice(0, Math.max(1, homeSectionAnchorMax - tail.length))}${tail}`;
      suffix += 1;
    }
    used.add(next);
    result[id] = next;
  }
  return result;
}

/** Mezcla lo guardado con los valores por defecto, sin perder campos nuevos. */
export function normalizeSiteSettings(value: unknown): SiteSettings {
  const data = object(value);
  const novedades = object(data.novedades);
  const videos = object(data.videos);
  const libros = object(data.libros);
  const about = object(data.about);
  const footer = object(data.footer);
  const social = object(data.social);
  const menu = object(data.menu);
  const headerButtons = object(data.headerButtons);
  const shop = object(data.shop);
  const bookNotes = object(data.bookNotes);
  const seo = object(data.seo);
  const d = siteSettingsDefaults;
  const seoText = (value: unknown, max: number) =>
    text(value, "").replace(/\s+/g, " ").trim().slice(0, max);
  const tagline = (value: unknown, fallback: string) =>
    text(value, fallback).replace(/\s+/g, " ").trim().slice(0, siteHeroTaglineMax);

  const menuItem = (id: SiteMenuItemId): SiteMenuItem => {
    const value = object(menu[id]);
    const fallback = d.menu[id];
    const label = text(value.label, fallback.label).trim();
    const labelEn = text(value.labelEn, fallback.labelEn).trim();
    return {
      label: label || fallback.label,
      labelEn: labelEn || fallback.labelEn,
    };
  };

  const socialLink = (
    value: unknown,
    fallback: SiteSocialLink,
  ): SiteSocialLink => {
    const item = object(value);
    return {
      enabled: item.enabled !== false,
      href: text(item.href, fallback.href),
    };
  };

  const headerButton = (
    value: unknown,
    fallback: SiteHeaderButton,
  ): SiteHeaderButton => {
    const item = object(value);
    const label = text(item.label, fallback.label)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60);
    const labelEn = text(item.labelEn, fallback.labelEn)
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60);
    const href = text(item.href, fallback.href).trim().slice(0, 1000);
    const safeHref = /^(https?:\/\/|\/|#)/i.test(href) ? href : fallback.href;
    return {
      label: label || fallback.label,
      labelEn: labelEn || fallback.labelEn,
      href: safeHref,
      enabled: item.enabled !== false,
    };
  };

  const customSocialLink = (
    value: unknown,
  ): SiteSocialCustomLink | null => {
    const item = object(value);
    const label = text(item.label, "").replace(/\s+/g, " ").trim().slice(0, 40);
    const href = text(item.href, "").trim().slice(0, 1000);
    if (!label || !href || !/^(https?:\/\/|\/|#)/i.test(href)) return null;
    const icon = text(item.icon, "").trim();
    return {
      label,
      href,
      enabled: item.enabled !== false,
      icon: isSocialIconId(icon) ? icon : "",
    };
  };
  const customSocial = (
    Array.isArray(social.custom) ? social.custom : []
  )
    .slice(0, 8)
    .map(customSocialLink)
    .filter((item): item is SiteSocialCustomLink => item !== null);

  const instagramSocial = socialLink(social.instagram, d.social.instagram);
  const tiktokSocial = socialLink(social.tiktok, d.social.tiktok);

  const notesList = (value: unknown, fallback: string[]): string[] => {
    if (!Array.isArray(value)) return fallback;
    return value
      .map((item) => text(item, "").trim().slice(0, 320))
      .filter(Boolean)
      .slice(0, 6);
  };

  return {
    menuBarColor: text(data.menuBarColor, d.menuBarColor),
    whatsappPhone:
      normalizeWhatsappPhone(data.whatsappPhone) || d.whatsappPhone,
    heroTagline: tagline(data.heroTagline, d.heroTagline),
    heroTaglineEn: tagline(data.heroTaglineEn, d.heroTaglineEn),
    seo: {
      homeTitle: seoText(seo.homeTitle, siteSeoTitleMax),
      homeDescription: seoText(seo.homeDescription, siteSeoDescriptionMax),
      booksTitle: seoText(seo.booksTitle, siteSeoTitleMax),
      booksDescription: seoText(seo.booksDescription, siteSeoDescriptionMax),
      resourcesTitle: seoText(seo.resourcesTitle, siteSeoTitleMax),
      resourcesDescription: seoText(
        seo.resourcesDescription,
        siteSeoDescriptionMax,
      ),
    },
    sectionAnchors: normalizeSectionAnchors(data.sectionAnchors),
    menu: Object.fromEntries(
      siteMenuItemIds.map((id) => [id, menuItem(id)]),
    ) as SiteMenuSettings,
    headerButtons: {
      instagram: headerButton(headerButtons.instagram, {
        ...d.headerButtons.instagram,
        href: instagramSocial.href,
      }),
      tiktok: headerButton(headerButtons.tiktok, {
        ...d.headerButtons.tiktok,
        href: tiktokSocial.href,
      }),
      books: headerButton(headerButtons.books, d.headerButtons.books),
    },
    shop: {
      buyLabel:
        text(shop.buyLabel, d.shop.buyLabel).trim().slice(0, 60) ||
        d.shop.buyLabel,
      buyLabelEn:
        text(shop.buyLabelEn, d.shop.buyLabelEn).trim().slice(0, 60) ||
        d.shop.buyLabelEn,
    },
    novedades: {
      title: text(novedades.title, d.novedades.title),
      titleEn: text(novedades.titleEn, d.novedades.titleEn),
      background: text(novedades.background, d.novedades.background),
      titleColor: color(novedades.titleColor),
    },
    videos: {
      title: text(videos.title, d.videos.title),
      titleEn: text(videos.titleEn, d.videos.titleEn),
      subtitle: text(videos.subtitle, d.videos.subtitle),
      subtitleEn: text(videos.subtitleEn, d.videos.subtitleEn),
      highlight: text(videos.highlight, d.videos.highlight),
      highlightEn: text(videos.highlightEn, d.videos.highlightEn),
      ctaLabel: text(videos.ctaLabel, d.videos.ctaLabel),
      ctaLabelEn: text(videos.ctaLabelEn, d.videos.ctaLabelEn),
      ctaHref: text(videos.ctaHref, d.videos.ctaHref),
      background: text(videos.background, d.videos.background),
      titleColor: color(videos.titleColor),
      textColor: color(videos.textColor),
    },
    libros: {
      title: text(libros.title, d.libros.title),
      titleEn: text(libros.titleEn, d.libros.titleEn),
      background: text(libros.background, d.libros.background),
      titleColor: color(libros.titleColor),
      textColor: color(libros.textColor),
    },
    bookNotes: {
      es: notesList(bookNotes.es, d.bookNotes.es),
      en: notesList(bookNotes.en, d.bookNotes.en),
    },
    about: {
      mode: about.mode === "carousel" ? "carousel" : "video",
      eyebrow: text(about.eyebrow, d.about.eyebrow),
      eyebrowEn: text(about.eyebrowEn, d.about.eyebrowEn),
      title: text(about.title, d.about.title),
      titleEn: text(about.titleEn, d.about.titleEn),
      subtitle: text(about.subtitle, d.about.subtitle),
      subtitleEn: text(about.subtitleEn, d.about.subtitleEn),
      text: text(about.text, d.about.text),
      textEn: text(about.textEn, d.about.textEn),
      ctaLabel: text(about.ctaLabel, d.about.ctaLabel),
      ctaLabelEn: text(about.ctaLabelEn, d.about.ctaLabelEn),
      ctaHref: text(about.ctaHref, d.about.ctaHref),
      videoUrl: text(about.videoUrl, d.about.videoUrl),
      posterUrl: text(about.posterUrl, d.about.posterUrl),
      background: text(about.background, d.about.background),
      titleColor: color(about.titleColor),
      textColor: color(about.textColor),
    },
    footer: {
      banner1Href: text(footer.banner1Href, d.footer.banner1Href),
      banner2Href: text(footer.banner2Href, d.footer.banner2Href),
    },
    social: {
      instagram: socialLink(social.instagram, d.social.instagram),
      x: socialLink(social.x, d.social.x),
      tiktok: socialLink(social.tiktok, d.social.tiktok),
      custom: customSocial,
    },
  };
}
