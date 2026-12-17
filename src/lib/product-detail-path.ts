/**
 * Compatibilidad con el catálogo heredado por query (`?product=`).
 * La ruta pública limpia del catálogo y de las fichas es `/libros`.
 */
export const PRODUCT_DETAIL_PATH = "/libros";

export function productDetailHref(productSlug: string): string {
  return `${PRODUCT_DETAIL_PATH}?product=${encodeURIComponent(productSlug)}`;
}
