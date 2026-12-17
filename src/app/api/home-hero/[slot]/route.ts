import { NextResponse } from "next/server";
import {
  homeHeroMediaFallback,
  isHomeHeroMediaSlot,
} from "@/content/home-hero";
import {
  readHomeHeroMedia,
  readHomeHeroMediaUrl,
} from "@/lib/home-hero-store";
import { HERO_IMAGE_CACHE } from "@/lib/api-cache";
import { readEdgeCache, writeEdgeCache } from "@/lib/edge-cache";

/**
 * Sirve las imágenes y el vídeo del hero.
 * Sin archivo subido: redirige al asset estático original del sitio.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ slot: string }> },
) {
  const { slot } = await context.params;
  if (!isHomeHeroMediaSlot(slot)) {
    return new Response("Medio desconocido", { status: 404 });
  }

  /* Si ya vive en Cloudinary, redirigir: el navegador lo pide directo al CDN. */
  try {
    const direct = await readHomeHeroMediaUrl(slot);
    if (direct) {
      return new Response(null, {
        status: 307,
        headers: { Location: direct, "Cache-Control": HERO_IMAGE_CACHE },
      });
    }
  } catch {
    /* sigue con el respaldo de siempre */
  }

  const cached = await readEdgeCache(request);
  if (cached) return cached;

  const fallback = homeHeroMediaFallback[slot];

  try {
    const file = await readHomeHeroMedia(slot);
    if (!file) {
      if (!fallback) return new Response("Sin vídeo", { status: 404 });
      return NextResponse.redirect(new URL(fallback, request.url), {
        status: 307,
        headers: { "Cache-Control": HERO_IMAGE_CACHE },
      });
    }

    const bytes = new Uint8Array(file.bytes);
    const video = file.contentType.startsWith("video/");
    const tag = `"${file.bytes.length.toString(16)}-${file.bytes[0] ?? 0}${file.bytes[file.bytes.length - 1] ?? 0}"`;
    const headers = {
      "Content-Type": file.contentType,
      "Cache-Control": HERO_IMAGE_CACHE,
      ETag: tag,
      "Accept-Ranges": "bytes",
    };
    if (request.headers.get("if-none-match") === tag) {
      return new Response(null, { status: 304, headers });
    }
    if (!video) {
      const response = new Response(bytes, { headers });
      await writeEdgeCache(request, response);
      return response;
    }

    const total = bytes.byteLength;
    const range = request.headers.get("range");
    const match = range?.match(/bytes=(\d*)-(\d*)/);
    if (!match) {
      return new Response(bytes, {
        headers: { ...headers, "Content-Length": String(total) },
      });
    }
    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Number(match[2]) : total - 1;
    if (start > end || end >= total) {
      return new Response(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${total}` },
      });
    }
    return new Response(bytes.slice(start, end + 1), {
      status: 206,
      headers: {
        ...headers,
        "Content-Length": String(end - start + 1),
        "Content-Range": `bytes ${start}-${end}/${total}`,
      },
    });
  } catch {
    if (fallback) {
      return NextResponse.redirect(new URL(fallback, request.url), {
        status: 307,
        headers: { "Cache-Control": HERO_IMAGE_CACHE },
      });
    }
    return new Response("Medio no disponible", { status: 404 });
  }
}
