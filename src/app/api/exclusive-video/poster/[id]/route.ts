import { readExclusiveVideoPoster } from "@/lib/exclusive-videos";
import { readEdgeCache, writeEdgeCache } from "@/lib/edge-cache";

/**
 * Sirve el póster de un vídeo exclusivo.
 * La URL lleva `?v=<updated_at>`, así que se puede cachear para siempre.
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
    return new Response("Vídeo desconocido", { status: 404 });
  }

  try {
    const file = await readExclusiveVideoPoster(numeric);
    if (!file) return new Response("Sin póster", { status: 404 });

    const response = new Response(new Uint8Array(file.bytes), {
      headers: {
        "Content-Type": file.contentType,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
    await writeEdgeCache(request, response);
    return response;
  } catch {
    return new Response("Imagen no disponible", { status: 404 });
  }
}
