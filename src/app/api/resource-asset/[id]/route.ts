import {
  readResourceAsset,
  readResourceAssetUrl,
} from "@/lib/resources";

/** Nombre seguro para Content-Disposition (incluye el parámetro utf-8). */
function contentDisposition(filename: string, download: boolean): string {
  const fallback = filename.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'");
  return `${download ? "attachment" : "inline"}; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

/**
 * Sirve una imagen del cuerpo o un PDF adjunto.
 * `?download=1` fuerza la descarga. Los blobs son inmutables: caché eterna.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const numeric = Number(id);
  if (!Number.isInteger(numeric) || numeric <= 0) {
    return new Response("Archivo desconocido", { status: 404 });
  }

  try {
    const direct = await readResourceAssetUrl(numeric);
    if (direct) {
      return new Response(null, {
        status: 307,
        headers: { Location: direct },
      });
    }
    const file = await readResourceAsset(numeric);
    if (!file) return new Response("Sin archivo", { status: 404 });

    const download = new URL(request.url).searchParams.has("download");
    const isImage = file.contentType.startsWith("image/");

    return new Response(new Uint8Array(file.bytes), {
      headers: {
        "Content-Type": file.contentType,
        "Content-Length": String(file.bytes.byteLength),
        "Content-Disposition": contentDisposition(
          file.filename,
          download || !isImage,
        ),
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Archivo no disponible", { status: 404 });
  }
}
