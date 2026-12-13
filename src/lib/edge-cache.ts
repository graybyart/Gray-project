/**
 * Caché de borde para las imágenes que sirve el Worker.
 *
 * Cloudflare no cachea automáticamente las respuestas de un Worker. Estas
 * imágenes son inmutables (la URL lleva `?v=`), así que se guardan en el
 * cache del data center para no volver a consultar Supabase en cada visita.
 * En desarrollo no existe `caches` y las funciones no hacen nada.
 */
type EdgeCache = {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
};

function edgeCache(): EdgeCache | null {
  const storage = (
    globalThis as typeof globalThis & {
      caches?: { default?: EdgeCache };
    }
  ).caches;
  return storage?.default ?? null;
}

export async function readEdgeCache(
  request: Request,
): Promise<Response | null> {
  if (request.method !== "GET" || request.headers.has("range")) return null;
  try {
    return (await edgeCache()?.match(request)) ?? null;
  } catch {
    return null;
  }
}

export async function writeEdgeCache(
  request: Request,
  response: Response,
): Promise<void> {
  if (
    request.method !== "GET" ||
    request.headers.has("range") ||
    response.status !== 200
  ) {
    return;
  }
  const cache = edgeCache();
  if (!cache) return;
  await cache.put(request, response.clone()).catch(() => {});
}
