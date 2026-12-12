/**
 * Acepta una URL de TikTok o un ID numérico y devuelve el ID del vídeo.
 *
 * Se usa para abrir el reproductor embebido de TikTok en el modal de la home.
 * Las URLs cortas (`vm.tiktok.com`, `vt.tiktok.com`) se resuelven antes de
 * guardar con `resolveTikTokShortUrl()`.
 */
export function parseTikTokVideoId(value: string): string | null {
  const raw = value.trim();
  if (!raw) return null;

  if (/^\d{10,25}$/.test(raw)) return raw;

  let url: URL;
  try {
    url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
  if (host !== "tiktok.com" && !host.endsWith(".tiktok.com")) return null;

  /* @usuario/video/ID, embed/v2/ID, embed/ID y player/v1/ID. */
  const match = url.pathname.match(
    /\/(?:video|embed(?:\/v2)?|player\/v1)\/(\d{10,25})(?:\/|$)/,
  );
  return match?.[1] ?? null;
}

/** Enlaces que TikTok comparte desde la app y que redirigen al vídeo. */
export function isTikTokShortUrl(value: string): boolean {
  const raw = value.trim();
  if (!raw) return false;

  let url: URL;
  try {
    url = new URL(raw.startsWith("http") ? raw : `https://${raw}`);
  } catch {
    return false;
  }

  const host = url.hostname.replace(/^www\./, "").replace(/^m\./, "");
  if (host === "vm.tiktok.com" || host === "vt.tiktok.com") return true;
  /* tiktok.com/t/<código> es otro formato de enlace corto. */
  return host === "tiktok.com" && url.pathname.startsWith("/t/");
}

/**
 * Sigue las redirecciones de un enlace corto de TikTok hasta la URL canónica
 * del vídeo (`/@usuario/video/ID`). Devuelve null si no llega a un vídeo.
 */
export async function resolveTikTokShortUrl(
  value: string,
): Promise<string | null> {
  if (!isTikTokShortUrl(value)) return null;

  let current = value.trim().startsWith("http")
    ? value.trim()
    : `https://${value.trim()}`;

  try {
    for (let hop = 0; hop < 4; hop += 1) {
      if (parseTikTokVideoId(current)) {
        const url = new URL(current);
        return `${url.origin}${url.pathname}`;
      }

      const response = await fetch(current, {
        redirect: "manual",
        headers: { "user-agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(8000),
      });
      const location = response.headers.get("location");
      if (!location) return null;
      current = new URL(location, current).toString();
    }
  } catch {
    return null;
  }

  return null;
}
