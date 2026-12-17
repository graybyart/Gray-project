/**
 * Medios del hero de la home (Diseño 3).
 *
 * Los archivos subidos viven en Cloudinary y su URL pública se guarda en
 * `public.home_hero.media_url`. Las filas antiguas con bytea se sirven por la
 * ruta de compatibilidad. Si un slot no tiene archivo, se usa el asset de
 * `public/`, así el sitio nunca queda vacío.
 *
 * La configuración de YouTube vive en `public.home_hero_config`.
 */

import {
  homeHeroExtension,
  homeHeroMediaFallback,
  homeHeroMediaLabels,
  homeHeroMediaSlots,
  isHomeHeroMediaSlot,
  isHomeHeroVideoSlot,
  type HomeHeroMediaSlot,
} from "@/content/home-hero";
import { createSupabaseAdmin } from "@/lib/supabase/client";
import {
  deleteMediaByUrl,
  isMissingMediaUrlColumn,
  isStoredMediaUrl,
  uploadMedia,
} from "@/lib/media-storage";

export {
  homeHeroExtension,
  homeHeroMediaFallback,
  homeHeroMediaLabels,
  homeHeroMediaSlots,
  isHomeHeroMediaSlot,
  isHomeHeroVideoSlot,
};
export type { HomeHeroMediaSlot };

const MEDIA_TABLE = "home_hero";
const CONFIG_TABLE = "home_hero_config";

const contentTypes: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
  webm: "video/webm",
};

function decodeBytea(value: unknown): Buffer {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (value instanceof ArrayBuffer) return Buffer.from(value);
  const text = String(value);
  if (text.startsWith("\\x")) return Buffer.from(text.slice(2), "hex");
  return Buffer.from(text, "base64");
}

/* Caché de proceso de los bytes del hero. Cada entrada guarda la revisión
   (`updated_at`) con la que se leyó; antes de reutilizarla se consulta solo esa
   fecha (consulta barata), de modo que un cambio hecho desde el panel se vea
   aunque la action y la ruta de API vivan en módulos o procesos distintos. */
type CachedMedia = {
  value: { bytes: Buffer; contentType: string } | null;
  revision: string;
  epoch: number;
};
const cacheEpoch = { current: 0 };
const mediaCache = new Map<HomeHeroMediaSlot, CachedMedia>();

function cacheGet(slot: HomeHeroMediaSlot): CachedMedia | undefined {
  const entry = mediaCache.get(slot);
  if (!entry || entry.epoch !== cacheEpoch.current) return undefined;
  return entry;
}

function cacheSet(
  value: { bytes: Buffer; contentType: string } | null,
  revision: string,
): CachedMedia {
  return { value, revision, epoch: cacheEpoch.current };
}

export function clearHomeHeroCache(): void {
  cacheEpoch.current += 1;
  mediaCache.clear();
}

export async function readHomeHeroMedia(
  slot: HomeHeroMediaSlot,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!process.env.SUPABASE_SECRET_KEY) return null;

  const supabase = createSupabaseAdmin();
  const cached = cacheGet(slot);

  const { data: revisionRow, error: revisionError } = await supabase
    .from(MEDIA_TABLE)
    .select("updated_at")
    .eq("slot", slot)
    .maybeSingle();
  if (revisionError) throw new Error(revisionError.message);

  const revision = revisionRow
    ? String(revisionRow.updated_at ?? "")
    : "missing";
  if (cached && cached.revision === revision) return cached.value;
  if (!revisionRow) {
    mediaCache.set(slot, cacheSet(null, revision));
    return null;
  }

  const { data, error } = await supabase
    .from(MEDIA_TABLE)
    .select("content_type, image")
    .eq("slot", slot)
    .maybeSingle();

  if (error) throw new Error(error.message);
  const rawImage = data?.image;
  const value =
    data && rawImage
      ? {
          bytes: decodeBytea(rawImage),
          contentType: String(
            data.content_type ?? "application/octet-stream",
          ),
        }
      : null;
  mediaCache.set(slot, cacheSet(value, revision));
  return value;
}

/**
 * Origen público de un medio del hero:
 * - URL directa de Cloudinary si ya está migrado/subido;
 * - ruta /api de compatibilidad si quedó guardado como binario en Supabase;
 * - null si el slot no tiene archivo.
 */
export async function readHomeHeroSource(
  slot: HomeHeroMediaSlot,
): Promise<string | null> {
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  const supabase = createSupabaseAdmin();
  const response = await supabase
    .from(MEDIA_TABLE)
    .select("media_url, content_type")
    .eq("slot", slot)
    .maybeSingle();
  let row = response.data as {
    media_url?: string | null;
    content_type?: string | null;
  } | null;
  if (response.error && isMissingMediaUrlColumn(response.error)) {
    const legacy = await supabase
      .from(MEDIA_TABLE)
      .select("content_type")
      .eq("slot", slot)
      .maybeSingle();
    row = legacy.data as { content_type?: string | null } | null;
  } else if (response.error || !row) {
    return null;
  }
  if (!row) return null;
  const url = String(row.media_url ?? "").trim();
  if (/^https?:\/\//i.test(url)) return url;
  if (row.content_type) return `/api/home-hero/${slot}`;
  return null;
}

/** URL directa de Cloudinary del slot, si existe (para redirecciones de /api). */
export async function readHomeHeroMediaUrl(
  slot: HomeHeroMediaSlot,
): Promise<string | null> {
  const source = await readHomeHeroSource(slot);
  return source && source.startsWith("http") ? source : null;
}

export async function homeHeroMediaExists(
  slot: HomeHeroMediaSlot,
): Promise<boolean> {
  if (!process.env.SUPABASE_SECRET_KEY) return false;
  const source = await readHomeHeroSource(slot);
  return Boolean(source);
}

export async function saveHomeHeroMedia(
  slot: HomeHeroMediaSlot,
  bytes: Buffer,
  extension: string,
): Promise<void> {
  const contentType = contentTypes[extension] ?? "application/octet-stream";
  const supabase = createSupabaseAdmin();

  const { data: previous } = await supabase
    .from(MEDIA_TABLE)
    .select("media_url")
    .eq("slot", slot)
    .maybeSingle();
  const previousUrl = previous?.media_url ? String(previous.media_url) : null;

  const uploaded = await uploadMedia({
    bytes,
    contentType,
    extension,
    folder: `hero/${slot}`,
  });

  const { error } = await supabase.from(MEDIA_TABLE).upsert({
    slot,
    content_type: contentType,
    image: null,
    media_url: uploaded.url,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    if (isMissingMediaUrlColumn(error)) {
      /* Antes de ejecutar supabase/media_storage.sql: se guarda como antes. */
      await deleteMediaByUrl(uploaded.url);
      const legacy = await supabase.from(MEDIA_TABLE).upsert({
        slot,
        content_type: contentType,
        image: `\\x${bytes.toString("hex")}`,
        updated_at: new Date().toISOString(),
      });
      if (legacy.error) throw new Error(legacy.error.message);
      clearHomeHeroCache();
      return;
    }
    await deleteMediaByUrl(uploaded.url);
    throw new Error(error.message);
  }
  if (
    previousUrl &&
    previousUrl !== uploaded.url &&
    isStoredMediaUrl(previousUrl)
  ) {
    await deleteMediaByUrl(previousUrl);
  }
  clearHomeHeroCache();
}

export async function deleteHomeHeroMedia(
  slot: HomeHeroMediaSlot,
): Promise<void> {
  const supabase = createSupabaseAdmin();
  const { data: previous } = await supabase
    .from(MEDIA_TABLE)
    .select("media_url")
    .eq("slot", slot)
    .maybeSingle();
  const { error } = await supabase.from(MEDIA_TABLE).delete().eq("slot", slot);
  if (error) throw new Error(error.message);
  if (previous?.media_url) await deleteMediaByUrl(String(previous.media_url));
  clearHomeHeroCache();
}

export async function homeHeroMediaRevision(): Promise<string> {
  if (!process.env.SUPABASE_SECRET_KEY) return "0";
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(MEDIA_TABLE)
    .select("slot, updated_at");
  if (error || !data) return "0";
  return data.map((row) => `${row.slot}:${row.updated_at}`).join("|");
}

/** Comprueba que la tabla exista y que haya clave de servidor. */
export async function homeHeroStorageReady(): Promise<boolean> {
  if (!process.env.SUPABASE_SECRET_KEY) return false;
  const supabase = createSupabaseAdmin();
  const { error } = await supabase
    .from(MEDIA_TABLE)
    .select("slot")
    .limit(1);
  return !error;
}

/** URL de YouTube guardada (vacía = usar el vídeo por defecto). */
export async function readHomeHeroYoutube(): Promise<string> {
  if (!process.env.SUPABASE_SECRET_KEY) return "";
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(CONFIG_TABLE)
    .select("video_youtube")
    .eq("id", 1)
    .maybeSingle();
  return error || !data ? "" : String(data.video_youtube ?? "");
}

export async function saveHomeHeroYoutube(value: string): Promise<void> {
  const supabase = createSupabaseAdmin();
  const { error } = await supabase.from(CONFIG_TABLE).upsert({
    id: 1,
    video_youtube: value,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  clearHomeHeroCache();
}

/** Enlace del banner bajo Libros (vacío = abrir la imagen en grande). */
export async function readHomeHeroBannerHref(): Promise<string> {
  if (!process.env.SUPABASE_SECRET_KEY) return "";
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(CONFIG_TABLE)
    .select("banner_href")
    .eq("id", 1)
    .maybeSingle();
  return error || !data ? "" : String(data.banner_href ?? "");
}

export async function saveHomeHeroBannerHref(value: string): Promise<void> {
  const supabase = createSupabaseAdmin();
  const { error } = await supabase.from(CONFIG_TABLE).upsert({
    id: 1,
    banner_href: value,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
  clearHomeHeroCache();
}
