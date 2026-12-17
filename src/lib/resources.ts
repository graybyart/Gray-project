/**
 * Recursos: lectura pública, guardado desde el panel y blobs (portadas,
 * imágenes del cuerpo y PDFs).
 *
 * Los ficheros nuevos se suben a Cloudinary (URL pública directa, caché
 * inmutable). Las filas antiguas con bytea o bucket privado se siguen leyendo
 * como respaldo hasta ejecutar la migración.
 */

import { FilterXSS } from "xss";
import {
  normalizeResourceSlug,
  normalizeResourceUrl,
  parseResourceAttachments,
  resourceBodyMax,
  resourceExcerptMax,
  resourceMax,
  resourceSlugFromTitle,
  resourceSlugMax,
  resourceTitleMax,
  type ResourceAttachment,
  type ResourceRecord,
} from "@/content/resources";
import { createSupabaseAdmin } from "@/lib/supabase/client";
import {
  deleteMediaByUrl,
  extensionForContentType,
  isStoredMediaUrl,
  uploadMedia,
} from "@/lib/media-storage";

export type { ResourceAttachment, ResourceRecord };

const TABLE = "resources";
const ASSETS = "resource_assets";
type Row = {
  id: number;
  slug: string;
  title: string;
  seo_title?: string | null;
  seo_description?: string | null;
  excerpt: string;
  body: string;
  cover_url: string | null;
  cover_content_type: string | null;
  attachments: unknown;
  published: boolean | null;
  published_at: string;
  updated_at: string;
};

function decodeBytea(value: unknown): Buffer {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (value instanceof ArrayBuffer) return Buffer.from(value);
  const text = String(value);
  if (text.startsWith("\\x")) return Buffer.from(text.slice(2), "hex");
  return Buffer.from(text, "base64");
}

const BASE_SELECT =
  "id, slug, title, excerpt, body, cover_url, cover_content_type, attachments, published, published_at, updated_at";
const SELECT = `${BASE_SELECT}, seo_title, seo_description`;

function toRecord(row: Row): ResourceRecord {
  return {
    id: Number(row.id),
    slug: String(row.slug ?? ""),
    title: String(row.title ?? ""),
    seoTitle: String(row.seo_title ?? ""),
    seoDescription: String(row.seo_description ?? ""),
    excerpt: String(row.excerpt ?? ""),
    body: String(row.body ?? ""),
    coverUrl: String(row.cover_url ?? ""),
    hasCover: Boolean(row.cover_content_type),
    attachments: parseResourceAttachments(row.attachments),
    published: row.published !== false,
    publishedAt: String(row.published_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  };
}

export async function readResources(includeDrafts = false): Promise<ResourceRecord[]> {
  if (!process.env.SUPABASE_SECRET_KEY) return [];
  const supabase = createSupabaseAdmin();
  const query = (columns: string) => {
    let request = supabase
      .from(TABLE)
      .select(columns)
      .order("published_at", { ascending: false })
      .order("id", { ascending: false });
    if (!includeDrafts) request = request.eq("published", true);
    return request;
  };

  let response = await query(SELECT);
  if (response.error) response = await query(BASE_SELECT);
  const { data, error } = response;
  if (error || !data) return [];
  return (data as unknown as Row[]).map(toRecord);
}

export async function readResourceBySlug(
  slug: string,
  includeDrafts = false,
): Promise<ResourceRecord | null> {
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  const supabase = createSupabaseAdmin();
  const query = (columns: string) => {
    let request = supabase.from(TABLE).select(columns).eq("slug", slug);
    if (!includeDrafts) request = request.eq("published", true);
    return request.maybeSingle();
  };

  let response = await query(SELECT);
  if (response.error) response = await query(BASE_SELECT);
  const { data, error } = response;
  if (error || !data) return null;
  return toRecord(data as unknown as Row);
}

export async function resourcesReady(): Promise<boolean> {
  if (!process.env.SUPABASE_SECRET_KEY) return false;
  const supabase = createSupabaseAdmin();
  const [resources, assets] = await Promise.all([
    supabase.from(TABLE).select("id").limit(1),
    supabase.from(ASSETS).select("id").limit(1),
  ]);
  return !resources.error && !assets.error;
}

/**
 * Solo se permite HTML del editor: sin scripts, sin iframes y con estilos
 * limitados (alineación, color y fondo de texto).
 */
const bodyFilter = new FilterXSS({
  whiteList: {
    p: ["style"],
    h2: ["style"],
    h3: ["style"],
    h4: ["style"],
    strong: [],
    b: [],
    em: [],
    i: [],
    u: [],
    s: [],
    strike: [],
    code: [],
    pre: [],
    blockquote: [],
    ul: [],
    ol: [],
    li: ["style"],
    a: ["href", "target", "rel", "title"],
    img: ["src", "alt", "title", "width", "height"],
    hr: [],
    br: [],
    span: ["style"],
    mark: ["style", "data-color"],
    figure: [],
    figcaption: [],
  },
  stripIgnoreTag: true,
  stripIgnoreTagBody: ["script", "style", "iframe", "object", "embed", "form"],
});

const ALLOWED_DECLARATION = [
  /^text-align:\s*(left|right|center|justify)$/i,
  /^background-color:\s*(#[0-9a-f]{3,8}|rgba?\([\d.,%\s]+\))$/i,
  /^color:\s*(#[0-9a-f]{3,8}|rgba?\([\d.,%\s]+\))$/i,
];

/** Deja solo declaraciones CSS seguras dentro de un atributo style. */
function sanitizeStyleValue(value: string): string {
  const kept = value
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.length > 0)
    .filter((part) => ALLOWED_DECLARATION.some((rule) => rule.test(part)));
  return kept.join("; ");
}

export function sanitizeResourceBody(html: string): string {
  const clean = bodyFilter.process(html.slice(0, resourceBodyMax));

  // xss deja pasar el atributo style tal cual: lo revalidamos declaración a
  // declaración para que solo queden alineación, color y fondo.
  return clean
    .replace(/\sstyle="([^"]*)"/gi, (match, css: string) => {
      const safe = sanitizeStyleValue(css);
      return safe ? ` style="${safe}"` : "";
    })
    .replace(
      /<a\b([^>]*?)href="(https?:\/\/[^"]*)"([^>]*)>/gi,
      (match, before: string, href: string, after: string) => {
        const attrs = `${before}${after}`.replace(/\s(target|rel)="[^"]*"/gi, "");
        return `<a${attrs} href="${href}" target="_blank" rel="noopener noreferrer">`;
      },
    )
    .trim();
}

export type ResourceSaveInput = {
  id: number | null;
  title: string;
  slug: string;
  seoTitle: string;
  seoDescription: string;
  excerpt: string;
  body: string;
  coverUrl: string;
  keepCover: boolean;
  published: boolean;
  attachments: ResourceAttachment[];
  cover?: { bytes: Buffer; extension: string } | null;
};

const coverContentTypes: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

export async function saveResource(
  input: ResourceSaveInput,
): Promise<{ id: number; slug: string }> {
  if (!process.env.SUPABASE_SECRET_KEY) {
    throw new Error("Falta SUPABASE_SECRET_KEY.");
  }

  const supabase = createSupabaseAdmin();
  const title = String(input.title ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, resourceTitleMax);
  const excerpt = String(input.excerpt ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, resourceExcerptMax);
  const body = sanitizeResourceBody(String(input.body ?? ""));
  const coverUrl = normalizeResourceUrl(input.coverUrl);
  const attachments = parseResourceAttachments(input.attachments);

  const seoTitle = String(input.seoTitle ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  const seoDescription = String(input.seoDescription ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 320);
  const patch: Record<string, unknown> = {
    title,
    seo_title: seoTitle,
    seo_description: seoDescription,
    excerpt,
    body,
    attachments,
    published: input.published,
    updated_at: new Date().toISOString(),
  };

  let previousCoverUrl: string | null = null;
  if (input.id && (input.cover || !input.keepCover)) {
    const { data: current } = await supabase
      .from(TABLE)
      .select("cover_url, cover_content_type")
      .eq("id", input.id)
      .maybeSingle();
    if (current && !current.cover_content_type && current.cover_url) {
      previousCoverUrl = String(current.cover_url);
    }
  }

  let uploadedCoverUrl: string | null = null;
  if (input.cover) {
    const uploaded = await uploadMedia({
      bytes: input.cover.bytes,
      contentType:
        coverContentTypes[input.cover.extension] ?? "image/webp",
      extension: input.cover.extension,
      folder: "recursos/portadas",
    });
    uploadedCoverUrl = uploaded.url;
    patch.cover_content_type = null;
    patch.cover_image = null;
    patch.cover_url = uploaded.url;
  } else if (coverUrl) {
    patch.cover_content_type = null;
    patch.cover_image = null;
    patch.cover_url = coverUrl;
  } else if (!input.keepCover) {
    patch.cover_content_type = null;
    patch.cover_image = null;
    patch.cover_url = "";
  }

  const cleanupReplacedCover = async () => {
    if (
      previousCoverUrl &&
      isStoredMediaUrl(previousCoverUrl) &&
      previousCoverUrl !== patch.cover_url
    ) {
      await deleteMediaByUrl(previousCoverUrl);
    }
  };

  const withoutSeoColumns = (value: Record<string, unknown>) => {
    const legacy = { ...value };
    delete legacy.seo_title;
    delete legacy.seo_description;
    return legacy;
  };
  const missingSeoColumn = (message: string) =>
    /seo_title|seo_description/i.test(message);

  if (input.id) {
    const slug =
      normalizeResourceSlug(input.slug) || resourceSlugFromTitle(title);
    let response = await supabase
      .from(TABLE)
      .update({ ...patch, slug })
      .eq("id", input.id)
      .select("id, slug")
      .single();
    if (response.error && missingSeoColumn(response.error.message)) {
      response = await supabase
        .from(TABLE)
        .update({ ...withoutSeoColumns(patch), slug })
        .eq("id", input.id)
        .select("id, slug")
        .single();
    }
    const { data, error } = response;
    if (error) {
      if (uploadedCoverUrl) await deleteMediaByUrl(uploadedCoverUrl);
      throw new Error(
        error.message.includes("duplicate")
          ? "Ese enlace (slug) ya está en uso."
          : error.message,
      );
    }
    await cleanupReplacedCover();
    return { id: Number(data.id), slug: String(data.slug ?? slug) };
  }

  const existing = await readResources(true);
  if (existing.length >= resourceMax) {
    if (uploadedCoverUrl) await deleteMediaByUrl(uploadedCoverUrl);
    throw new Error(`Máximo ${resourceMax} recursos.`);
  }

  const base = normalizeResourceSlug(input.slug) || resourceSlugFromTitle(title);
  let candidate = base;
  let suffix = 2;
  while (existing.some((item) => item.slug === candidate)) {
    candidate = `${base.slice(0, resourceSlugMax - 3)}-${suffix}`;
    suffix += 1;
  }

  let response = await supabase
    .from(TABLE)
    .insert({ ...patch, slug: candidate })
    .select("id, slug")
    .single();
  if (response.error && missingSeoColumn(response.error.message)) {
    response = await supabase
      .from(TABLE)
      .insert({ ...withoutSeoColumns(patch), slug: candidate })
      .select("id, slug")
      .single();
  }
  const { data, error } = response;
  if (error) {
    if (uploadedCoverUrl) await deleteMediaByUrl(uploadedCoverUrl);
    throw new Error(error.message);
  }
  return { id: Number(data.id), slug: String(data.slug ?? candidate) };
}

export async function deleteResource(id: number): Promise<void> {
  if (!Number.isInteger(id) || id <= 0) throw new Error("Recurso desconocido.");
  const supabase = createSupabaseAdmin();
  const { data: current } = await supabase
    .from(TABLE)
    .select("cover_url, cover_content_type")
    .eq("id", id)
    .maybeSingle();
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (error) throw new Error(error.message);
  if (current && !current.cover_content_type && current.cover_url) {
    await deleteMediaByUrl(String(current.cover_url));
  }
}

/**
 * La columna `storage_path` llega con la migración de supabase/resources.sql.
 * Si aún no existe, se sigue guardando en la base (límite práctico menor).
 * En los archivos nuevos guarda la URL pública de Cloudinary; en los antiguos puede
 * guardar la ruta del bucket privado de Supabase (se sigue leyendo así).
 */
let storageColumnReady: boolean | null = null;

async function hasStorageColumn(): Promise<boolean> {
  if (storageColumnReady !== null) return storageColumnReady;
  const supabase = createSupabaseAdmin();
  const { error } = await supabase
    .from(ASSETS)
    .select("storage_path")
    .limit(1);
  storageColumnReady = !error;
  return storageColumnReady;
}

/** Marca que identifica una referencia a Storage guardada en la columna bytea. */
const STORAGE_MARKER = "\u0000GRAYSTORAGE:";

function filenameExtension(filename: string): string {
  const match = /\.([a-zA-Z0-9]{1,8})$/.exec(filename.trim());
  return match?.[1]?.toLowerCase() ?? "";
}

export async function saveResourceAsset(input: {
  bytes: Buffer;
  contentType: string;
  filename: string;
  kind: "image" | "file";
}): Promise<{ id: number; url: string }> {
  if (!process.env.SUPABASE_SECRET_KEY) {
    throw new Error("Falta SUPABASE_SECRET_KEY.");
  }

  const supabase = createSupabaseAdmin();
  const base = {
    kind: input.kind,
    filename: input.filename.slice(0, 140),
    content_type: input.contentType,
    size: input.bytes.byteLength,
  };

  const columnReady = await hasStorageColumn();

  // Archivos en Cloudinary: URL pública directa, sin límite de la base.
  let uploaded: { url: string; path: string } | null = null;
  try {
    const extension =
      input.contentType && input.contentType !== "application/octet-stream"
        ? extensionForContentType(input.contentType, filenameExtension(input.filename) || "bin")
        : filenameExtension(input.filename) || "bin";
    uploaded = await uploadMedia({
      bytes: input.bytes,
      contentType: input.contentType || "application/octet-stream",
      extension,
      folder: input.kind === "image" ? "recursos/imagenes" : "recursos/archivos",
      downloadFilename:
        input.kind === "file" ? input.filename.slice(0, 140) : undefined,
    });

    const payload: Record<string, unknown> = columnReady
      ? { ...base, storage_path: uploaded.url, bytes: null }
      : { ...base, bytes: `\\x${input.bytes.toString("hex")}` };

    const { data, error } = await supabase
      .from(ASSETS)
      .insert(payload)
      .select("id")
      .single();

    if (error) {
      await deleteMediaByUrl(uploaded.url);
      throw new Error(error.message);
    }
    return { id: Number(data.id), url: uploaded.url };
  } catch (storageError) {
    if (uploaded) await deleteMediaByUrl(uploaded.url);
    // Sin columna de almacenamiento: se guarda dentro de la base como antes.
    if (columnReady || input.bytes.byteLength > 12 * 1024 * 1024) {
      throw storageError;
    }
    const { data, error } = await supabase
      .from(ASSETS)
      .insert({ ...base, bytes: `\\x${input.bytes.toString("hex")}` })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    return { id: Number(data.id), url: `/api/resource-asset/${Number(data.id)}` };
  }
}

type AssetRow = {
  filename: string | null;
  content_type: string | null;
  storage_path?: string | null;
  bytes: unknown;
};

/** URL pública directa del archivo si ya vive en Cloudinary. */
export async function readResourceAssetUrl(id: number): Promise<string | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(ASSETS)
    .select("storage_path")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  const stored = String(data.storage_path ?? "").trim();
  if (!stored) return null;
  if (isStoredMediaUrl(stored)) return stored;
  return null;
}

export async function readResourceAsset(id: number): Promise<{
  bytes: Buffer;
  contentType: string;
  filename: string;
} | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!process.env.SUPABASE_SECRET_KEY) return null;

  const supabase = createSupabaseAdmin();
  let row: AssetRow | null = null;

  const withPath = await supabase
    .from(ASSETS)
    .select("filename, content_type, storage_path, bytes")
    .eq("id", id)
    .maybeSingle();

  if (withPath.error) {
    const fallback = await supabase
      .from(ASSETS)
      .select("filename, content_type, bytes")
      .eq("id", id)
      .maybeSingle();
    if (fallback.error) return null;
    row = (fallback.data as unknown as AssetRow) ?? null;
  } else {
    row = (withPath.data as unknown as AssetRow) ?? null;
  }

  if (!row) return null;
  const filename = String(row.filename ?? "archivo");
  const contentType = String(row.content_type ?? "application/octet-stream");

  const rawBytes = row.bytes ? decodeBytea(row.bytes) : null;
  const asText = rawBytes
    ? rawBytes.subarray(0, 64).toString("utf8")
    : "";

  let storagePath = row.storage_path ? String(row.storage_path) : "";
  if (!storagePath && asText.startsWith(STORAGE_MARKER) && rawBytes) {
    storagePath = rawBytes.toString("utf8").slice(STORAGE_MARKER.length);
  }
  /* URL pública de Cloudinary: la ruta /api/resource-asset redirige antes de llegar acá. */
  if (/^https?:\/\//i.test(storagePath)) return null;

  if (storagePath) {
    const { data: blob, error: downloadError } = await supabase.storage
      .from("recursos")
      .download(storagePath);
    if (downloadError || !blob) return null;
    return {
      bytes: Buffer.from(await blob.arrayBuffer()),
      contentType,
      filename,
    };
  }

  if (!rawBytes) return null;
  return { bytes: rawBytes, contentType, filename };
}

/** URL directa de la portada si ya está en Cloudinary (o es una URL manual). */
export async function readResourceCoverUrl(id: number): Promise<string | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(TABLE)
    .select("cover_url")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return normalizeResourceUrl(data.cover_url);
}

export async function readResourceCover(
  id: number,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!process.env.SUPABASE_SECRET_KEY) return null;

  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(TABLE)
    .select("cover_content_type, cover_image")
    .eq("id", id)
    .maybeSingle();

  if (error || !data || !data.cover_image) return null;
  return {
    bytes: decodeBytea(data.cover_image),
    contentType: String(data.cover_content_type ?? "image/webp"),
  };
}
