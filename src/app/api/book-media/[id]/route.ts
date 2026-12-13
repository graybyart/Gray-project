import { readBookMediaFile } from "@/lib/books";
import { readEdgeCache, writeEdgeCache } from "@/lib/edge-cache";

/**
 * Sirve un medio (imagen o vídeo) del detalle de un libro.
 * Soporta Range para que los vídeos se puedan reproducir y buscar.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const cached = await readEdgeCache(request);
  if (cached) return cached;
  const { id } = await context.params;
  const numeric = Number(id);
  if (!Number.isInteger(numeric) || numeric <= 0) {
    return new Response("Medio desconocido", { status: 404 });
  }

  try {
    const file = await readBookMediaFile(numeric);
    if (!file) return new Response("Sin medio", { status: 404 });

    const bytes = new Uint8Array(file.bytes);
    const total = bytes.byteLength;
    const headers = {
      "Content-Type": file.contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
      "Accept-Ranges": "bytes",
    };

    const range = request.headers.get("range");
    const match = range?.match(/bytes=(\d*)-(\d*)/);
    if (!match) {
      const response = new Response(bytes, {
        headers: { ...headers, "Content-Length": String(total) },
      });
      await writeEdgeCache(request, response);
      return response;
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
    return new Response("Medio no disponible", { status: 404 });
  }
}
