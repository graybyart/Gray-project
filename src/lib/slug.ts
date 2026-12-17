/**
 * Utilidades únicas para armar slugs y anclas en todo el sitio.
 *
 * Regla fija: todo contenido con página propia guarda su `slug` editable en
 * el panel y se sirve en una ruta limpia (`/libros/<slug>`, `/recursos/<slug>`,
 * etc.). No crear rutas de plantilla nuevas.
 */

/** Normaliza un texto a slug: minúsculas, sin acentos, solo a-z 0-9 y guiones. */
export function normalizeSlug(value: unknown, max = 80): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max)
    .replace(/-+$/g, "");
}

/**
 * Slug automático a partir de un título. Reserva 3 caracteres para poder
 * agregar un sufijo (`-2`, `-3`) si el enlace ya está en uso.
 */
export function slugFromTitle(
  value: string,
  fallback: string,
  max = 80,
): string {
  return normalizeSlug(value, Math.max(1, max - 3)) || fallback;
}

/** Busca un slug libre dentro de una lista de slugs ya usados. */
export function uniqueSlug(
  base: string,
  taken: readonly string[],
  max = 80,
): string {
  const used = new Set(taken);
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    const tail = `-${suffix}`;
    candidate = `${base.slice(0, Math.max(1, max - tail.length))}${tail}`;
    suffix += 1;
  }
  return candidate;
}
