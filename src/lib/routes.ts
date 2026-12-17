/**
 * Constructores centrales de URLs públicas.
 *
 * Todo enlace interno a libros, recursos o secciones de la home pasa por acá:
 * si mañana cambia una ruta base o un ancla editable, se actualiza en un solo
 * lugar y no quedan strings sueltos repartidos por los componentes.
 */

import type {
  HomeSectionAnchors,
  HomeSectionId,
} from "@/content/site-settings";

export const LIBROS_PATH = "/libros";
export const RECURSOS_PATH = "/recursos";

export function bookPath(slug: string): string {
  return `${LIBROS_PATH}/${encodeURIComponent(slug)}`;
}

export function resourcePath(slug: string): string {
  return `${RECURSOS_PATH}/${encodeURIComponent(slug)}`;
}

/** Ancla de una sección de la home (siempre empieza con `#`). */
export function homeSectionHash(
  anchors: HomeSectionAnchors,
  id: HomeSectionId,
): string {
  return `#${anchors[id]}`;
}

/** Link directo compartible a una sección de la home (`/#novedades`). */
export function homeSectionHref(
  anchors: HomeSectionAnchors,
  id: HomeSectionId,
): string {
  return `/${homeSectionHash(anchors, id)}`;
}

/**
 * Si una URL o hash trae el ancla histórica de una sección (`#libros`), la
 * traduce al ancla actual configurada en el panel. Así los links ya
 * compartidos siguen funcionando después de renombrar una sección.
 */
export function applyHomeAnchors(
  href: string,
  anchors: HomeSectionAnchors,
  defaults: HomeSectionAnchors,
): string {
  const trimmed = href.trim();
  if (!trimmed) return trimmed;
  const hashIndex = trimmed.indexOf("#");
  if (hashIndex < 0) return trimmed;
  const base = trimmed.slice(0, hashIndex);
  const rawAnchor = trimmed.slice(hashIndex + 1);
  if (!rawAnchor || rawAnchor === "anc-top" || rawAnchor === "top") {
    return trimmed;
  }
  for (const id of Object.keys(anchors) as HomeSectionId[]) {
    if (rawAnchor === anchors[id] || rawAnchor === defaults[id]) {
      return `${base}#${anchors[id]}`;
    }
  }
  return trimmed;
}

/** Devuelve el id actual de la sección para un hash histórico, o null. */
export function resolveLegacyHomeAnchor(
  rawAnchor: string,
  anchors: HomeSectionAnchors,
  defaults: HomeSectionAnchors,
): string | null {
  for (const id of Object.keys(anchors) as HomeSectionId[]) {
    if (rawAnchor === defaults[id] && rawAnchor !== anchors[id]) {
      return anchors[id];
    }
  }
  return null;
}
