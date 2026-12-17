/**
 * Recursos: artículos con imagen de portada, texto enriquecido y adjuntos.
 *
 * El contenido editorial vive en `public.resources`; las imágenes del cuerpo y
 * los PDFs se suben a Cloudinary (URL pública directa) y `public.resource_assets`
 * guarda los metadatos. `/api/resource-asset/<id>` solo redirige a los antiguos.
 */

import { normalizeSlug, slugFromTitle } from "@/lib/slug";

export const resourceTitleMax = 120;
export const resourceSeoTitleMax = 120;
export const resourceSeoDescriptionMax = 320;
export const resourceExcerptMax = 300;
export const resourceSlugMax = 80;
export const resourceBodyMax = 400_000;
export const resourceCoverUrlMax = 500;
export const resourceAttachmentMax = 10;
export const resourceMax = 200;
export const resourceImageMaxBytes = 8 * 1024 * 1024;
export const resourceFileMaxBytes = 30 * 1024 * 1024;

export type ResourceAttachment = {
  assetId: number;
  filename: string;
  contentType: string;
  size: number;
};

export type ResourceRecord = {
  id: number;
  slug: string;
  title: string;
  seoTitle: string;
  seoDescription: string;
  excerpt: string;
  body: string;
  coverUrl: string;
  hasCover: boolean;
  attachments: ResourceAttachment[];
  published: boolean;
  publishedAt: string;
  updatedAt: string;
};

const imageExtensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function resourceImageExtension(type: string): string | null {
  return imageExtensions[type] ?? null;
}

/** Etiqueta corta que se muestra en el icono del adjunto (PDF, ZIP, PNG…). */
export function resourceFileLabel(
  filename: string,
  contentType: string,
): string {
  const fromName = filename.split(".").pop()?.trim().toUpperCase() ?? "";
  if (fromName && fromName.length <= 4 && /^[A-Z0-9]+$/.test(fromName)) {
    return fromName;
  }
  const fromType = contentType.split("/").pop()?.split(";")[0]?.trim() ?? "";
  return fromType.slice(0, 4).toUpperCase() || "FILE";
}

/** Tipo de archivo subido como adjunto: imagen o genérico. */
export function resourceAssetKind(contentType: string): "image" | "file" {
  return contentType.startsWith("image/") ? "image" : "file";
}

/** URL relativa de la portada subida, con versión para invalidar la caché. */
export function resourceCoverSrc(resource: {
  id: number;
  hasCover: boolean;
  coverUrl: string;
  updatedAt: string;
}): string {
  if (resource.coverUrl) return resource.coverUrl;
  if (resource.hasCover) {
    return `/api/resource-cover/${resource.id}?v=${encodeURIComponent(resource.updatedAt)}`;
  }
  return "";
}

/** Acepta rutas del proyecto y URLs http(s). */
export function normalizeResourceUrl(value: unknown): string {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (text.startsWith("/")) return text;
  if (/^https?:\/\/\S+$/i.test(text)) return text;
  return "";
}

export function resourceSlugFromTitle(title: string): string {
  return slugFromTitle(title, "recurso", resourceSlugMax);
}

export function normalizeResourceSlug(value: unknown): string {
  return normalizeSlug(value, resourceSlugMax);
}

const months = {
  es: [
    "enero",
    "febrero",
    "marzo",
    "abril",
    "mayo",
    "junio",
    "julio",
    "agosto",
    "septiembre",
    "octubre",
    "noviembre",
    "diciembre",
  ],
  en: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
} as const;

/** Fecha editorial estable (sin depender de la zona horaria del visitante). */
export function formatResourceDate(iso: string, lang: "es" | "en"): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const day = date.getUTCDate();
  const month = months[lang][date.getUTCMonth()] ?? "";
  const year = date.getUTCFullYear();
  return lang === "es"
    ? `${day} de ${month} de ${year}`
    : `${month} ${day}, ${year}`;
}

export function formatResourceSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Valida el JSON de adjuntos que llega del panel. */
export function parseResourceAttachments(value: unknown): ResourceAttachment[] {
  if (!Array.isArray(value)) return [];
  const items: ResourceAttachment[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const assetId = Number(item.assetId);
    if (!Number.isInteger(assetId) || assetId <= 0) continue;
    items.push({
      assetId,
      filename: String(item.filename ?? "archivo.pdf")
        .trim()
        .slice(0, 140),
      contentType: String(item.contentType ?? "application/pdf").slice(0, 100),
      size: Number(item.size ?? 0) || 0,
    });
    if (items.length >= resourceAttachmentMax) break;
  }
  return items;
}
