/**
 * ÚNICO punto de configuración editable del sitio.
 *
 * Nombre del artista, título, email, redes y año viven aquí.
 * Si hay que cambiar la identidad del sitio, se cambia en este fichero.
 *
 * @see DESIGN.md — los tokens visuales no se tocan aquí, van en globals.css
 */

import { productDetailHref } from "@/lib/product-detail-path";

export type SiteNavLink = {
  readonly kind: "link";
  readonly href: string;
  readonly label: string;
};

export type SiteNavExternal = {
  readonly kind: "external";
  readonly href: string;
  readonly label: string;
};

export type SiteNavSoon = {
  readonly kind: "soon";
  readonly label: string;
};

export type SiteNavDropdownItem = {
  readonly href: string;
  readonly label: string;
};

export type SiteNavDropdown = {
  readonly kind: "dropdown";
  readonly label: string;
  readonly items: readonly SiteNavDropdownItem[];
};

export type SiteNavItem =
  | SiteNavLink
  | SiteNavExternal
  | SiteNavSoon
  | SiteNavDropdown;

const whatsappPhone = "5491112345678";

const siteEmail = "hola@grayby.com.ar";

export const site = {
  /** Nombre del artista / marca. */
  name: "GrayArt",

  /** Marca junto al logo en header y heroes. */
  wordmark: "GRAYBY",

  /** Título corto (metadata y pestaña del navegador). */
  shortName: "GRAYBY",

  /** Descripción para <title> y meta description. */
  description:
    "Libros e ilustración de autoría. Edición completa o por temas.",

  /** URL de producción. Usada por metadataBase, sitemap y robots. */
  url:
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    "https://www.grayby.com.ar",

  /** Año fijado a mano: no usar new Date() en el shell (cacheComponents). */
  year: 2026,

  /**
   * themeColor del viewport. Debe coincidir con `--canvas` en
   * src/app/globals.css: la API de metadata exige un literal, no admite
   * var(). Es la única duplicación de color admitida en el proyecto.
   */
  themeColor: "#f5f5f7",

  /** Email de contacto. Se usa como mailto: — no es un formulario. */
  email: siteEmail,

  /**
   * WhatsApp (solo dígitos, con código de país). Ej.: 5491112345678
   * Genera enlace wa.me en el header.
   */
  whatsappPhone,

  /** Logo oficial: `public/media/marca/logo.png?v=20261213`. */
  logoSrc: "/media/marca/logo.png?v=20261213",

  /** Logo navbar diseño 3: `public/media/marca/logo-secundario.png`. */
  logoSecondarySrc: "/media/marca/logo-secundario.png",

  /** Banner principal bajo el navbar (`banner-expansive.png`, 2089×753). */
  homeBannerSrc: "/media/hero/banner.png",
  homeBannerAlt: "Grayby art — ilustración y libros de autoría",

  /** Hero del diseño 2 (`hero2.png`). */
  homeBannerDesign2Src: "/media/hero/collage.png",
  homeBannerDesign2Alt:
    "Collage de ilustración Grayby — personajes y estilos de autoría",

  /** Hero diseño 10 — split diagonal (referencia comisiones / SATO). */
  homeDesign10: {
    wordmark: "SATO",
    headline: "Ilustraciones que cuentan tu historia",
    subline: "Comisiones abiertas de arte anime y personajes originales.",
    ctaLabel: "Ver comisiones",
    ctaHref: "/#libros",
    contactLabel: "Contacto",
    contactHref: `mailto:${siteEmail}`,
    imageSrc: "/media/hero/ilustracion-paneles.png",
    imageAlt: "Ilustración anime — composición en tres paneles de color",
  },

  /** Rótulo vertical del hero diseño 2 (una línea, rotada). */
  homeBannerDesign2SideLabel: "GRAYBYART - GRAYBYART",

  /** Ilustración de fondo en heroes alternativos (placeholder). */
  heroIllustrationSrc: "/media/hero/ilustracion.svg",
  heroIllustrationAlt:
    "Ilustración de autoría — fondo de la pantalla inicial",

  /** Enlaces externos. Editar o eliminar los que no apliquen. */
  links: {
    instagram: "https://www.instagram.com/grayby_art/",
    x: "https://x.com/graybyart",
    facebook: "",
    tiktok: "https://www.tiktok.com/@grayby_",
    youtube: "https://www.youtube.com/@GraybyArt",
    pinterest: "https://ar.pinterest.com/GRAYBYART/",
    deviantart: "",
    behance: "",
    linkedin: "",
  },

  /** Navegación principal del sitio. */
  nav: [
    { kind: "link", href: "/", label: "Inicio" },
    {
      kind: "dropdown",
      label: "Libros",
      items: [
        { href: "/#libros", label: "Libros" },
        {
          href: productDetailHref("fundamentos-dibujo"),
          label: "Edición completa",
        },
        {
          href: productDetailHref("formas-espacio-3d"),
          label: "Tema I",
        },
        {
          href: productDetailHref("anatomia-constructiva"),
          label: "Tema II",
        },
        {
          href: productDetailHref("apunte-dibujo"),
          label: "Tema III",
        },
        {
          href: productDetailHref("rostro-proporciones"),
          label: "Tema IV",
        },
      ],
    },
    { kind: "link", href: "/#portafolio", label: "Obra" },
  ] as SiteNavItem[],
} as const;

export type Site = typeof site;

/** Enlace wa.me a partir de `site.whatsappPhone`. */
export function whatsappUrl(phone: string = site.whatsappPhone): string {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits}`;
}
