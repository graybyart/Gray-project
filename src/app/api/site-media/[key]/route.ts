import { NextResponse } from "next/server";
import {
  siteMediaKeys,
  type SiteMediaKey,
} from "@/content/site-settings";
import {
  readSiteMedia,
  readSiteMediaUrl,
} from "@/lib/site-settings";
import { PUBLIC_CACHE } from "@/lib/api-cache";
import { readEdgeCache, writeEdgeCache } from "@/lib/edge-cache";

const ALL_KEYS = new Set<string>([
  ...Object.values(siteMediaKeys.logos),
  ...siteMediaKeys.menu,
  ...Object.values(siteMediaKeys.background),
  ...siteMediaKeys.about,
  ...siteMediaKeys.footer,
]);

const DEFAULT_FOOTER_BANNER =
  "https://lds-img.finalfantasyxiv.com/h/m/3n6GaWJzqSFh4SknUACjViTxTo.jpg";

function fallbackFor(key: string): string | null {
  if (key === siteMediaKeys.logos.letters) {
    return "/media/logo-alternative/logo-gris.png";
  }
  if (key === siteMediaKeys.logos.round) {
    return "/media/marca/logo.png?v=20261213";
  }
  if (siteMediaKeys.menu.includes(key as (typeof siteMediaKeys.menu)[number])) {
    const number = key.replace("menu-", "").padStart(2, "0");
    return `/assets/teaser/img/top/chara/chara_${number}.png`;
  }
  if (
    siteMediaKeys.footer.includes(key as (typeof siteMediaKeys.footer)[number])
  ) {
    return DEFAULT_FOOTER_BANNER;
  }
  return null;
}

/**
 * Sirve las imágenes editables de Configuraciones.
 * Si una imagen del menú o del footer todavía no se subió, redirige al asset
 * original para que el sitio nunca quede vacío.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ key: string }> },
) {
  const { key } = await context.params;
  if (!ALL_KEYS.has(key)) {
    return new Response("Imagen desconocida", { status: 404 });
  }

  const direct = await readSiteMediaUrl(key as SiteMediaKey);
  if (direct) {
    return new Response(null, {
      status: 307,
      headers: { Location: direct.url, "Cache-Control": PUBLIC_CACHE },
    });
  }

  const cached = await readEdgeCache(request);
  if (cached) return cached;

  const file = await readSiteMedia(key as SiteMediaKey);
  if (!file) {
    const fallback = fallbackFor(key);
    if (fallback) {
      return NextResponse.redirect(new URL(fallback, request.url), {
        status: 307,
        headers: { "Cache-Control": PUBLIC_CACHE },
      });
    }
    return new Response("Sin imagen", { status: 404 });
  }

  const tag = `"${file.bytes.length.toString(16)}-${file.bytes[0] ?? 0}${file.bytes[file.bytes.length - 1] ?? 0}"`;
  const headers = {
    "Content-Type": file.contentType,
    "Cache-Control": PUBLIC_CACHE,
    ETag: tag,
  };

  if (request.headers.get("if-none-match") === tag) {
    return new Response(null, { status: 304, headers });
  }

  const response = new Response(new Uint8Array(file.bytes), { headers });
  await writeEdgeCache(request, response);
  return response;
}
