/** Tipos y utilidades de los libros de la sección LIBROS (Diseño 3). */

import { normalizeSlug, slugFromTitle } from "@/lib/slug";

export const bookMax = 24;
export const bookSlugMax = 80;
export const bookTitleMax = 90;
export const bookDetailMax = 1200;
export const bookUrlMax = 1000;
export const bookTopicTitleMax = 120;
export const bookTopicSubtitleMax = 400;
export const bookTopicMax = 30;
export const bookGalleryMax = 8;
export const bookDetailTitleMax = 90;
export const bookDetailSubtitleMax = 400;
export const bookMediaUrlMax = 1000;
export const bookEndTitleMax = 90;
export const bookEndDescriptionMax = 800;
export const bookEndTopicMax = 120;
export const bookEndTopicsMax = 40;
export const bookEndPriceMax = 40;
export const bookWhopPlanIdMax = 80;
export const bookSeoTitleMax = 120;
export const bookSeoDescriptionMax = 320;

/** Las portadas del carrusel son verticales, 3:4. */
export const bookCoverRatio = "3:4";
export const bookCoverSize = "1200 × 1600 px";
export const bookCoverMinSize = "900 × 1200 px";

/** El carrusel del slide 1 del detalle respeta el A4 de las páginas. */
export const bookSlideRatio = "1:1,414 (A4 vertical)";
export const bookSlideSize = "2480 × 3508 px";
export const bookSlideMinSize = "1240 × 1754 px";

/** Las dos piezas del slide 1 son 4:3. */
export const bookFeatureRatio = "4:3";
export const bookFeatureSize = "1440 × 1080 px";
export const bookFeatureMinSize = "960 × 720 px";

export type BookMediaType = "image" | "video";

export type BookTopic = {
  title: string;
  subtitle: string;
  from: number;
  to: number;
  /** Imágenes propias del tema para el carrusel del slide 2. */
  images: BookMediaItem[];
};

/** Un medio del detalle (carrusel o pieza destacada). */
export type BookMediaItem = {
  id: number;
  type: BookMediaType;
  /** URL lista para mostrar (Cloudinary directa, URL manual o `/api/book-media/…` antiguo). */
  src: string;
  /** URL escrita a mano ("" si el archivo se subió). */
  url: string;
};

export type BookMediaInput = {
  id: number | null;
  type: BookMediaType;
  url: string;
};

/** Configuración del slide 3 (oferta final) de la ficha. */
export type BookEndConfig = {
  eyebrow: string;
  title: string;
  description: string;
  /** Temas extra además de los del libro. */
  topics: string[];
  priceArs: string;
  priceUsd: string;
  /** Link de venta para Argentina (ARS). */
  buyUrlArs: string;
  /** Link de venta para el resto del mundo (USD). */
  buyUrlUsd: string;
  /**
   * Plan ID de Whop para Argentina (`plan_…`). Si existe, el botón abre el
   * checkout embebido con precio en ARS; si no, cae al plan internacional.
   */
  whopPlanIdArs: string;
  /** Plan ID de Whop para el resto del mundo (precio en USD). */
  whopPlanIdUsd: string;
  image: BookMediaItem | null;
};

/** Un libro tal como lo lee el panel. */
export type BookRecord = {
  id: number;
  slug: string;
  /** Enlaces anteriores del libro: se redirigen a la ficha actual. */
  previousSlugs?: string[];
  title: string;
  detail: string;
  detailTitle: string;
  detailSubtitle: string;
  /** Título y descripción SEO de la ficha (vacío = usar los textos propios). */
  seoTitle: string;
  seoDescription: string;
  imageUrl: string;
  hasImage: boolean;
  code: string;
  note: string;
  price: number;
  discount: number | null;
  vertical: boolean;
  topics: BookTopic[];
  gallery: BookMediaItem[];
  feature1: BookMediaItem | null;
  feature2: BookMediaItem | null;
  end: BookEndConfig;
  updatedAt: string;
};

/** Un libro tal como lo consume la home y el detalle. */
export type BookPublic = {
  id: number;
  slug: string;
  title: string;
  detail: string;
  detailTitle: string;
  detailSubtitle: string;
  seoTitle: string;
  seoDescription: string;
  imageUrl: string;
  code: string;
  note: string;
  price: number;
  discount: number | null;
  vertical: boolean;
  topics: BookTopic[];
  gallery: BookMediaItem[];
  feature1: BookMediaItem | null;
  feature2: BookMediaItem | null;
  end: BookEndConfig;
};

export function bookImageExtension(type: string): string | null {
  if (type === "image/jpeg") return "jpg";
  if (type === "image/png") return "png";
  if (type === "image/webp") return "webp";
  return null;
}

export function bookVideoExtension(type: string): string | null {
  if (type.startsWith("video/mp4") || type === "video/quicktime") return "mp4";
  if (type.startsWith("video/webm")) return "webm";
  return null;
}

/**
 * Acepta el Plan ID (`plan_…`) o cualquier link de checkout de Whop que lo
 * contenga. Devuelve "" si está vacío y `null` si no hay un Plan ID válido.
 */
export function parseWhopPlanId(value: unknown): string | null {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  if (raw.length > bookUrlMax) return null;
  const match = raw.match(/plan_[A-Za-z0-9_]+/);
  if (!match) return null;
  return match[0].slice(0, bookWhopPlanIdMax);
}

export type WhopPlanIds = {
  /** Plan con precio en pesos argentinos. */
  ars: string;
  /** Plan con precio en dólares para el resto del mundo. */
  usd: string;
};

/**
 * Lee los dos planes de Whop guardados en `end_checkout_url`.
 *
 * Acepta el formato nuevo `{"ars":"plan_…","usd":"plan_…"}` y el formato
 * anterior con un único `plan_…`, que se interpreta como internacional.
 * Devuelve `null` si el contenido no es un Plan ID válido.
 */
export function parseWhopPlanIds(value: unknown): WhopPlanIds | null {
  const raw = String(value ?? "").trim();
  if (!raw) return { ars: "", usd: "" };

  if (raw.startsWith("{")) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }
    const record = parsed as Record<string, unknown>;
    const ars = parseWhopPlanId(record.ars ?? record.ar ?? "");
    const usd = parseWhopPlanId(
      record.usd ?? record.us ?? record.planId ?? record.plan ?? "",
    );
    if (ars === null || usd === null) return null;
    return { ars, usd };
  }

  const legacy = parseWhopPlanId(raw);
  if (legacy === null) return null;
  return { ars: "", usd: legacy };
}

/** Serializa los dos planes; `null` si alguno tiene un formato inválido. */
export function serializeWhopPlanIds(
  arsValue: unknown,
  usdValue: unknown,
): string | null {
  const ars = parseWhopPlanId(arsValue);
  const usd = parseWhopPlanId(usdValue);
  if (ars === null || usd === null) return null;
  if (!ars && !usd) return "";
  return JSON.stringify({ ars, usd });
}

/** Elige el plan según el país, con el otro como respaldo. */
export function resolveWhopPlanId(
  plans: Pick<BookEndConfig, "whopPlanIdArs" | "whopPlanIdUsd">,
  isArgentina: boolean,
): string {
  return isArgentina
    ? plans.whopPlanIdArs || plans.whopPlanIdUsd
    : plans.whopPlanIdUsd || plans.whopPlanIdArs;
}

export function normalizeBookSlug(value: unknown): string {
  return normalizeSlug(value, bookSlugMax);
}

export function bookSlugFromTitle(value: string): string {
  return slugFromTitle(value, "libro", bookSlugMax);
}

export function bookCoverUrl(value: string): string {
  const raw = value.trim();
  if (!raw) return "";
  if (raw.startsWith("/")) return raw.startsWith("//") ? "" : raw;
  try {
    const url = new URL(raw);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return url.toString();
    }
  } catch {
    return "";
  }
  return "";
}

/** Límite 0–9999 y ordenado (si viene invertido, se corrige). */
export function parseBookTopic(value: unknown): BookTopic | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const title = String(raw.title ?? "").replace(/\s+/g, " ").trim();
  if (!title) return null;
  const subtitle = String(raw.subtitle ?? "").trim().slice(0, bookTopicSubtitleMax);
  const from = Math.min(9999, Math.max(0, Math.trunc(Number(raw.from) || 0)));
  const to = Math.min(9999, Math.max(0, Math.trunc(Number(raw.to) || 0)));
  const [start, end] = from <= to ? [from, to] : [to, from];
  return {
    title: title.slice(0, bookTopicTitleMax),
    subtitle,
    from: start,
    to: end,
    images: [],
  };
}

export function parseBookTopics(value: unknown): BookTopic[] {
  const list = Array.isArray(value) ? value : [];
  return list
    .map(parseBookTopic)
    .filter((topic): topic is BookTopic => topic !== null)
    .slice(0, bookTopicMax);
}

/** Páginas totales a partir de los rangos de los temas. */
export function bookPages(
  topics: readonly { from: number; to: number }[],
): number {
  return topics.reduce(
    (total, topic) => total + Math.max(0, topic.to - topic.from + 1),
    0,
  );
}

export const bookDetailDefault =
  "Aprende los principios esenciales del dibujo desde cero. Descubre cómo observar, construir formas, comprender las proporciones y dar volumen a tus ilustraciones. Una guía práctica para desarrollar tus habilidades y ganar confianza en cada trazo.";

export const bookTopicDefaults: BookTopic[] = [
  { title: "Introducción al dibujo", subtitle: "", from: 4, to: 9, images: [] },
  { title: "Materiales y herramientas", subtitle: "", from: 10, to: 17, images: [] },
  { title: "El lenguaje de las líneas", subtitle: "", from: 18, to: 25, images: [] },
  { title: "Formas y construcción", subtitle: "", from: 26, to: 35, images: [] },
];

/** Los nueve libros que ya muestra el carrusel. */
export const bookDefaults = [
  {
    title: "Window Seat",
    code: "LS 201",
    note: "",
    price: 0,
    discount: null,
    vertical: false,
    imageUrl: "/media/diseno2/imagenes-diseno3/1.webp",
  },
  {
    title: "Carry-On",
    code: "LS 203",
    note: "",
    price: 0,
    discount: null,
    vertical: false,
    imageUrl: "/media/diseno2/imagenes-diseno3/3.webp",
  },
  {
    title: "Red-Eye",
    code: "LS 207",
    note: "",
    price: 0,
    discount: null,
    vertical: true,
    imageUrl: "/media/diseno2/imagenes-diseno3/2.webp",
  },
  {
    title: "Duty Free",
    code: "LS 211",
    note: "",
    price: 0,
    discount: null,
    vertical: true,
    imageUrl: "/media/diseno2/imagenes-diseno3/4.webp",
  },
  {
    title: "Layover",
    code: "LS 214",
    note: "",
    price: 0,
    discount: null,
    vertical: true,
    imageUrl: "/media/diseno2/imagenes-diseno3/5.webp",
  },
  {
    title: "Arrivals Hall",
    code: "LS 218",
    note: "",
    price: 0,
    discount: null,
    vertical: true,
    imageUrl: "/media/diseno2/imagenes-diseno3/6.webp",
  },
  {
    title: "Final Call",
    code: "LS 222",
    note: "",
    price: 0,
    discount: null,
    vertical: false,
    imageUrl: "/media/diseno2/imagenes-diseno3/7.webp",
  },
  {
    title: "Lost Luggage",
    code: "LS 226",
    note: "",
    price: 0,
    discount: null,
    vertical: false,
    imageUrl: "/media/diseno2/imagenes-diseno3/1.webp",
  },
  {
    title: "Home Time",
    code: "LS 230",
    note: "",
    price: 0,
    discount: null,
    vertical: true,
    imageUrl: "/media/diseno2/imagenes-diseno3/2.webp",
  },
] as const;
