/**
 * Almacenamiento público de medios en Cloudinary.
 *
 * Las imágenes, vídeos y archivos subidos desde el panel se guardan en la
 * cuenta de Cloudinary del proyecto y la base guarda su URL directa
 * (`https://res.cloudinary.com/<cloud>/...`). El navegador los pide directo a
 * Cloudinary, sin pasar por el Worker de Next ni por Supabase: así no se gasta
 * CPU/memoria del Worker ni aparece el error 1102 de Cloudflare.
 *
 * Las imágenes raster se sirven con `f_auto,q_auto` para entregar el formato y
 * la calidad más livianos que acepte cada navegador.
 *
 * Variables de entorno (solo servidor):
 * - CLOUDINARY_CLOUD_NAME
 * - CLOUDINARY_API_KEY
 * - CLOUDINARY_API_SECRET
 */

import { getCloudflareContext } from "@opennextjs/cloudflare";

const LEGACY_R2_BASE = "https://media.grayby.com.ar";

type CloudinaryConfig = {
  cloud: string;
  key: string;
  secret: string;
};

function cloudinaryConfig(): CloudinaryConfig {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const key = process.env.CLOUDINARY_API_KEY?.trim();
  const secret = process.env.CLOUDINARY_API_SECRET?.trim();
  if (!cloud || !key || !secret) {
    throw new Error(
      "Falta configurar Cloudinary (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).",
    );
  }
  return { cloud, key, secret };
}

function cloudinaryAuth(config: CloudinaryConfig): string {
  return `Basic ${Buffer.from(`${config.key}:${config.secret}`).toString("base64")}`;
}

/** URL pública de un objeto guardado en nuestro Cloudinary. */
export function mediaPublicUrl(path: string): string {
  const { cloud } = cloudinaryConfig();
  return `https://res.cloudinary.com/${cloud}/${path.replace(/^\/+/, "")}`;
}

export function isStoredMediaUrl(url: string): boolean {
  const value = String(url || "").trim();
  if (!value) return false;
  if (value.startsWith(`${LEGACY_R2_BASE}/`)) return true;
  try {
    const { cloud } = cloudinaryConfig();
    return value.startsWith(`https://res.cloudinary.com/${cloud}/`);
  } catch {
    return false;
  }
}

const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/svg+xml": "svg",
  "image/x-icon": "ico",
  "image/vnd.microsoft.icon": "ico",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mp4",
  "application/pdf": "pdf",
};

/** Extensión segura a partir del tipo MIME. */
export function extensionForContentType(
  contentType: string,
  fallback = "bin",
): string {
  const type = (contentType || "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (IMAGE_EXTENSIONS[type]) return IMAGE_EXTENSIONS[type] ?? fallback;
  const subtype = type.split("/")[1]?.replace(/[^a-z0-9]+/g, "") ?? "";
  return subtype.slice(0, 8) || fallback;
}

export type UploadMediaInput = {
  bytes: Buffer | Uint8Array;
  contentType: string;
  extension: string;
  /** Carpeta lógica dentro de la cuenta (`libros`, `recursos`, `hero`…). */
  folder: string;
  /** Si es un archivo descargable, su nombre original. */
  downloadFilename?: string;
};

export type UploadedMedia = {
  /** URL pública directa de Cloudinary. */
  url: string;
  /** `public_id` del recurso en Cloudinary. */
  path: string;
};

function safeSegment(value: string, fallback: string): string {
  const clean = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return clean || fallback;
}

function sanitizeFolder(folder: string): string {
  return folder
    .split("/")
    .map((part) => safeSegment(part, "media"))
    .filter(Boolean)
    .join("/");
}

function uniqueId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function isRasterImage(contentType: string): boolean {
  return /^image\/(jpeg|jpg|png|webp|avif|gif|bmp|tiff)$/i.test(
    (contentType || "").split(";")[0]?.trim() ?? "",
  );
}

type CloudinaryUploadResponse = {
  secure_url?: string;
  public_id?: string;
  resource_type?: string;
  error?: { message?: string };
};

/**
 * Sube un archivo a Cloudinary y devuelve su URL pública directa.
 * Cada subida usa un nombre único (UUID) para que reemplazar una imagen nunca
 * pise la caché anterior.
 */
export async function uploadMedia(
  input: UploadMediaInput,
): Promise<UploadedMedia> {
  const config = cloudinaryConfig();
  const contentType = input.contentType || "application/octet-stream";
  const extension = safeSegment(
    input.extension.replace(/^\./, "").toLowerCase(),
    "bin",
  );
  const folder = `grayby/${sanitizeFolder(input.folder || "media")}`;
  const id = uniqueId();

  const isImage = contentType.startsWith("image/");
  const isVideo = contentType.startsWith("video/");
  const resourceType = isImage ? "image" : isVideo ? "video" : "raw";

  const form = new FormData();
  form.append(
    "file",
    new Blob([new Uint8Array(input.bytes)], { type: contentType }),
    `${id}.${extension}`,
  );
  form.append("folder", folder);
  /* En `raw` la extensión es parte del public_id; en imágenes/videos no. */
  form.append("public_id", resourceType === "raw" ? `${id}.${extension}` : id);
  form.append("overwrite", "false");

  let response: Response;
  try {
    response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloud)}/${resourceType}/upload`,
      {
        method: "POST",
        headers: { Authorization: cloudinaryAuth(config) },
        body: form,
      },
    );
  } catch {
    throw new Error(
      "No se pudo conectar con Cloudinary. Revisá la conexión e intentá de nuevo.",
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | CloudinaryUploadResponse
    | null;
  if (!response.ok || !payload?.secure_url) {
    throw new Error(
      payload?.error?.message || "No se pudo subir el archivo a Cloudinary.",
    );
  }

  let url = String(payload.secure_url);
  if (isRasterImage(contentType)) {
    /* Entrega WebP/AVIF/JPEG y calidad automática según el navegador. */
    url = url.replace("/upload/", "/upload/f_auto,q_auto/");
  }

  return {
    url,
    path: String(payload.public_id ?? `${folder}/${id}`),
  };
}

type ParsedCloudinaryUrl = {
  cloud: string;
  resourceType: string;
  publicId: string;
};

function parseCloudinaryUrl(url: string): ParsedCloudinaryUrl | null {
  const match = /^https?:\/\/res\.cloudinary\.com\/([^/]+)\/(image|video|raw)\/upload\/(.+)$/i.exec(
    url.trim(),
  );
  if (!match) return null;
  const cloud = match[1] ?? "";
  const resourceType = (match[2] ?? "").toLowerCase();
  const rest = match[3] ?? "";
  const parts = rest.split("/").filter(Boolean);
  /* Quitar segmentos de transformación iniciales y la versión `v123...`. */
  while (parts.length > 0) {
    const first = parts[0] ?? "";
    if (/^v\d+$/.test(first)) {
      parts.shift();
      break;
    }
    if (first.includes(",") || first.includes("_") || /^[a-z]{1,3}_/.test(first)) {
      parts.shift();
      continue;
    }
    break;
  }
  let publicId = parts.join("/");
  try {
    publicId = decodeURIComponent(publicId);
  } catch {
    /* se deja tal cual */
  }
  if (resourceType !== "raw") {
    publicId = publicId.replace(/\.[a-z0-9]{1,8}$/i, "");
  }
  if (!cloud || !publicId) return null;
  return { cloud, resourceType, publicId };
}

type LegacyR2Bucket = {
  delete(keys: string | string[]): Promise<void>;
};

function legacyR2Bucket(): LegacyR2Bucket | null {
  try {
    const context = getCloudflareContext();
    const env = context.env as unknown as {
      MEDIA_BUCKET?: LegacyR2Bucket;
    };
    return env?.MEDIA_BUCKET ?? null;
  } catch {
    return null;
  }
}

/**
 * Borra un archivo de Cloudinary a partir de su URL pública (y, por
 * compatibilidad, algún objeto viejo del bucket R2). Nunca lanza error.
 */
export async function deleteMediaByUrl(
  url: string | null | undefined,
): Promise<void> {
  const value = String(url ?? "").trim();
  if (!value) return;

  if (value.startsWith(`${LEGACY_R2_BASE}/`)) {
    const path = value.slice(LEGACY_R2_BASE.length + 1).split(/[?#]/)[0];
    const bucket = legacyR2Bucket();
    if (bucket && path) {
      try {
        await bucket.delete(path);
      } catch {
        /* ya no existe */
      }
    }
    return;
  }

  let config: CloudinaryConfig;
  try {
    config = cloudinaryConfig();
  } catch {
    return;
  }
  const parsed = parseCloudinaryUrl(value);
  if (!parsed || parsed.cloud !== config.cloud) return;

  try {
    const form = new FormData();
    form.append("public_id", parsed.publicId);
    form.append("invalidate", "true");
    await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloud)}/${parsed.resourceType}/destroy`,
      {
        method: "POST",
        headers: { Authorization: cloudinaryAuth(config) },
        body: form,
      },
    );
  } catch {
    /* Si el archivo ya no existe, no es un error para el panel. */
  }
}

/**
 * Comprueba si el error de Supabase se debe a que todavía falta ejecutar
 * `supabase/media_r2.sql` (columnas `media_url`).
 */
export function isMissingMediaUrlColumn(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /media_url|schema cache/i.test(message);
}
