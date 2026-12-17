/**
 * Transformaciones de entrega de Cloudinary.
 *
 * Las imágenes subidas se guardan con su URL pública original
 * (`.../image/upload/f_auto,q_auto/...`). Al mostrarlas en un espacio más
 * chico conviene pedirle a Cloudinary que las redimensione (`w_...`,
 * `c_limit`) para no descargar fotos enormes en el celular. `c_limit` nunca
 * agranda una imagen más chica que el ancho pedido.
 *
 * Solo se tocan imágenes de Cloudinary: las rutas locales (`/media/...`),
 * los vídeos y los PDFs se devuelven tal cual.
 */

const CLOUDINARY_IMAGE_RE =
  /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/i;
const TRANSFORM_SEGMENT_RE = /^[a-z]{1,2}_/i;

export function cloudinaryImageUrl(url: string, width?: number): string {
  const value = String(url ?? "").trim();
  if (!value || !width || !Number.isFinite(width) || width <= 0) return value;
  if (/\.svg(?:$|[?#])/i.test(value)) return value;

  const match = CLOUDINARY_IMAGE_RE.exec(value);
  if (!match) return value;
  const base = match[1]!;
  const rest = match[2]!;
  const slash = rest.indexOf("/");
  if (slash <= 0) return value;

  const first = rest.slice(0, slash);
  let tokens: string[] = [];
  let path = rest;
  if (TRANSFORM_SEGMENT_RE.test(first)) {
    tokens = first.split(",").filter(Boolean);
    path = rest.slice(slash + 1);
  }

  /* Se reemplazan ancho, recorte, formato y calidad para que el resultado
     sea idempotente aunque la URL ya venga con `f_auto,q_auto`. */
  const kept = tokens.filter(
    (token) => !/^(?:w|h|c|dpr|q|f)_/i.test(token),
  );
  const next = [
    ...kept,
    `w_${Math.round(width)}`,
    "c_limit",
    "f_auto",
    "q_auto",
  ];
  return `${base}${next.join(",")}/${path}`;
}

/**
 * Arma un `srcset` con varios anchos de Cloudinary para que el navegador
 * elija el más chico que alcance según la pantalla. Devuelve `undefined` si
 * la URL no es de Cloudinary (así no se duplica una ruta local).
 */
export function cloudinarySrcSet(
  url: string,
  widths: readonly number[],
): string | undefined {
  const value = String(url ?? "").trim();
  if (!value || !CLOUDINARY_IMAGE_RE.test(value)) return undefined;
  if (/\.svg(?:$|[?#])/i.test(value)) return undefined;

  const unique = [...new Set(widths.filter((w) => w > 0).map((w) => Math.round(w)))].sort(
    (a, b) => a - b,
  );
  if (unique.length === 0) return undefined;

  return unique
    .map((width) => `${cloudinaryImageUrl(value, width)} ${width}w`)
    .join(", ");
}
