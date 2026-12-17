type HeaderReader = { get(name: string): string | null };

/**
 * País de la visita.
 *
 * En producción manda Cloudflare (`CF-IPCountry`). En desarrollo local ese
 * header no existe, así
 * que se puede fijar `GEO_COUNTRY_FALLBACK=AR` para probar el flujo argentino.
 * Como último recurso se usa la región de `Accept-Language`.
 */
export function resolveCountry(headers: HeaderReader): string {
  const geo = headers.get("cf-ipcountry");
  if (geo?.trim()) return geo.trim().toUpperCase();

  if (process.env.NODE_ENV !== "production") {
    const fallback = process.env.GEO_COUNTRY_FALLBACK?.trim().toUpperCase();
    if (fallback) return fallback;
  }

  const language = headers.get("accept-language") ?? "";
  const region = language.match(/\b[a-z]{2}-([a-z]{2})\b/i)?.[1];
  return region ? region.toUpperCase() : "";
}
