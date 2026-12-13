/**
 * País de la visita desde el navegador.
 *
 * Cloudflare expone `/cdn-cgi/trace` sin pasar por el Worker de la app; así
 * la página no necesita `headers()` ni se vuelve dinámica por geolocalización.
 * Si ese endpoint no está disponible (por ejemplo en desarrollo), se usa la
 * zona horaria y el idioma como respaldo.
 */

let countryPromise: Promise<boolean> | null = null;

function fallbackArgentina(): boolean {
  try {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
    if (
      timeZone === "America/Argentina/Buenos_Aires" ||
      timeZone.startsWith("America/Argentina/")
    ) {
      return true;
    }
    const languages =
      navigator.languages?.length > 0
        ? navigator.languages
        : [navigator.language];
    return languages.some((language) => /^es-AR$/i.test(language));
  } catch {
    return false;
  }
}

export function detectArgentina(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (countryPromise) return countryPromise;

  countryPromise = fetch("/cdn-cgi/trace", { cache: "no-store" })
    .then((response) => (response.ok ? response.text() : ""))
    .then((text) => {
      const location = text.match(/^loc=([A-Z]{2})$/m)?.[1];
      if (location) return location === "AR";
      return fallbackArgentina();
    })
    .catch(() => fallbackArgentina());

  return countryPromise;
}
