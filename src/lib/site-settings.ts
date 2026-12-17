/**
 * Persistencia de la configuración editable del sitio.
 *
 * `site_settings` guarda un único JSON; `site_media` guarda las imágenes
 * (URL pública de Cloudinary en `media_url`; binarios antiguos como respaldo)
 * identificadas por claves estables. Si las tablas no existen todavía, el
 * sitio sigue funcionando con los valores por defecto.
 */

import {
  footerMediaDefaults,
  normalizeSiteSettings,
  siteMediaKeys,
  siteSettingsDefaults,
  type SiteFooterMedia,
  type SiteMediaKey,
  type SiteMediaVersions,
  type SiteSettings,
} from "@/content/site-settings";
import { createSupabaseAdmin } from "@/lib/supabase/client";
import {
  deleteMediaByUrl,
  extensionForContentType,
  isMissingMediaUrlColumn,
  isStoredMediaUrl,
  uploadMedia,
} from "@/lib/media-storage";

const SETTINGS_TABLE = "site_settings";
const MEDIA_TABLE = "site_media";

export const siteMediaContentTypes: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
};

export function siteMediaExtension(contentType: string): string | null {
  const entry = Object.entries(siteMediaContentTypes).find(
    ([, type]) => type === contentType,
  );
  return entry ? entry[0] : null;
}

export async function readSiteSettings(): Promise<SiteSettings> {
  if (!process.env.SUPABASE_SECRET_KEY) return siteSettingsDefaults;
  try {
    const supabase = createSupabaseAdmin();
    const { data, error } = await supabase
      .from(SETTINGS_TABLE)
      .select("data")
      .eq("id", 1)
      .maybeSingle();
    if (error || !data) return siteSettingsDefaults;
    return normalizeSiteSettings(data.data);
  } catch {
    return siteSettingsDefaults;
  }
}

export async function saveSiteSettings(settings: SiteSettings): Promise<void> {
  if (!process.env.SUPABASE_SECRET_KEY) {
    throw new Error("Falta SUPABASE_SECRET_KEY en el entorno del servidor.");
  }
  const supabase = createSupabaseAdmin();
  const { error } = await supabase.from(SETTINGS_TABLE).upsert({
    id: 1,
    data: normalizeSiteSettings(settings),
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error(error.message);
}

export async function siteSettingsReady(): Promise<boolean> {
  if (!process.env.SUPABASE_SECRET_KEY) return false;
  try {
    const supabase = createSupabaseAdmin();
    const { error } = await supabase
      .from(SETTINGS_TABLE)
      .select("id")
      .limit(1);
    return !error;
  } catch {
    return false;
  }
}

type MediaRow = {
  content_type: string | null;
  image: unknown;
  media_url?: string | null;
  updated_at: string | null;
};

function decodeBytea(value: unknown): Buffer {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (value instanceof ArrayBuffer) return Buffer.from(value);
  const text = String(value);
  if (text.startsWith("\\x")) return Buffer.from(text.slice(2), "hex");
  return Buffer.from(text, "base64");
}

/** URL pública directa (Cloudinary) de una imagen editable, si existe. */
export async function readSiteMediaUrl(
  key: SiteMediaKey,
): Promise<{
  url: string;
  contentType: string;
  updatedAt: string;
} | null> {
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  try {
    const supabase = createSupabaseAdmin();
    const { data, error } = await supabase
      .from(MEDIA_TABLE)
      .select("media_url, content_type, updated_at")
      .eq("key", key)
      .maybeSingle<MediaRow>();
    if (error || !data) return null;
    const url = String(data.media_url ?? "").trim();
    if (!/^https?:\/\//i.test(url)) return null;
    return {
      url,
      contentType: String(data.content_type ?? "image/webp"),
      updatedAt: String(data.updated_at ?? ""),
    };
  } catch {
    return null;
  }
}

/** Bytes guardados en la base (formato anterior a Cloudinary). */
export async function readSiteMedia(
  key: SiteMediaKey,
): Promise<{
  bytes: Buffer;
  contentType: string;
  updatedAt: string;
} | null> {
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  try {
    const supabase = createSupabaseAdmin();
    const { data, error } = await supabase
      .from(MEDIA_TABLE)
      .select("content_type, image, updated_at")
      .eq("key", key)
      .maybeSingle<MediaRow>();
    if (error || !data?.image) return null;
    return {
      bytes: decodeBytea(data.image),
      contentType: String(data.content_type ?? "image/webp"),
      updatedAt: String(data.updated_at ?? ""),
    };
  } catch {
    return null;
  }
}

export async function saveSiteMedia(
  key: SiteMediaKey,
  bytes: Buffer,
  contentType: string,
): Promise<void> {
  if (!process.env.SUPABASE_SECRET_KEY) {
    throw new Error("Falta SUPABASE_SECRET_KEY en el entorno del servidor.");
  }
  const supabase = createSupabaseAdmin();

  const { data: previous } = await supabase
    .from(MEDIA_TABLE)
    .select("media_url")
    .eq("key", key)
    .maybeSingle();
  const previousUrl = previous?.media_url ? String(previous.media_url) : null;

  const extension =
    siteMediaExtension(contentType) ??
    extensionForContentType(contentType, "bin");
  const uploaded = await uploadMedia({
    bytes,
    contentType,
    extension,
    folder: `sitio/${key}`,
  });

  const { error } = await supabase.from(MEDIA_TABLE).upsert({
    key,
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
        key,
        content_type: contentType,
        image: `\\x${bytes.toString("hex")}`,
        updated_at: new Date().toISOString(),
      });
      if (legacy.error) throw new Error(legacy.error.message);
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
}

export async function deleteSiteMedia(key: SiteMediaKey): Promise<void> {
  if (!process.env.SUPABASE_SECRET_KEY) {
    throw new Error("Falta SUPABASE_SECRET_KEY en el entorno del servidor.");
  }
  const supabase = createSupabaseAdmin();
  const { data: previous } = await supabase
    .from(MEDIA_TABLE)
    .select("media_url")
    .eq("key", key)
    .maybeSingle();
  const { error } = await supabase.from(MEDIA_TABLE).delete().eq("key", key);
  if (error) throw new Error(error.message);
  if (previous?.media_url) await deleteMediaByUrl(String(previous.media_url));
}

/**
 * Valor listo para usar en el sitio por cada imagen configurada:
 * URL pública de Cloudinary si existe, o la ruta /api de compatibilidad si quedó
 * guardada en la base antes de la migración.
 */
export async function readSiteMediaVersions(): Promise<SiteMediaVersions> {
  if (!process.env.SUPABASE_SECRET_KEY) return {};
  try {
    const supabase = createSupabaseAdmin();
    let response = await supabase
      .from(MEDIA_TABLE)
      .select("key, media_url, updated_at");
    if (response.error && isMissingMediaUrlColumn(response.error)) {
      response = await supabase
        .from(MEDIA_TABLE)
        .select("key, updated_at") as unknown as typeof response;
    }
    const { data, error } = response;
    if (error || !data) return {};
    const versions: SiteMediaVersions = {};
    for (const row of data as {
      key: string;
      media_url?: string | null;
      updated_at: string;
    }[]) {
      const url = String(row.media_url ?? "").trim();
      const version = encodeURIComponent(String(row.updated_at ?? ""));
      versions[row.key as SiteMediaKey] = /^https?:\/\//i.test(url)
        ? url
        : row.key === "favicon"
          ? `/api/favicon?v=${version}`
          : `/api/site-media/${row.key}?v=${version}`;
    }
    return versions;
  } catch {
    return {};
  }
}

/**
 * Tres imágenes del footer (logo y los dos banners) con la misma fuente que la
 * portada: URL directa de Cloudinary si está subida, o respaldo directo si no.
 * Se usa en las fichas de libros, gracias y el endpoint del footer.
 */
export async function readFooterMedia(): Promise<SiteFooterMedia> {
  const versions = await readSiteMediaVersions();
  const pick = (value: string | undefined, fallback: string) => {
    const url = String(value ?? "").trim();
    return url || fallback;
  };
  return {
    brandLogoUrl: pick(
      versions[siteMediaKeys.logos.letters],
      footerMediaDefaults.brandLogoUrl,
    ),
    footerBanner1Url: pick(
      versions["footer-1"],
      footerMediaDefaults.footerBanner1Url,
    ),
    footerBanner2Url: pick(
      versions["footer-2"],
      footerMediaDefaults.footerBanner2Url,
    ),
  };
}

export async function siteMediaReady(): Promise<boolean> {
  if (!process.env.SUPABASE_SECRET_KEY) return false;
  try {
    const supabase = createSupabaseAdmin();
    const { error } = await supabase
      .from(MEDIA_TABLE)
      .select("key")
      .limit(1);
    return !error;
  } catch {
    return false;
  }
}
