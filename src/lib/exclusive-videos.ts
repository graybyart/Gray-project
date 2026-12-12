/**
 * Vídeos de la sección VIDEOS EXCLUSIVOS de la home (Diseño 3).
 *
 * Cada fila lleva un póster (imagen vertical 9:16) y un vídeo, ya sea subido
 * (bytea) o una URL (YouTube, MP4/WebM o ruta del proyecto). El póster manda
 * en el carrusel; si no hay vídeo, el botón de play muestra la imagen.
 */

import {
  exclusiveVideoDefaults,
  exclusiveVideoExtension,
  exclusiveVideoMax,
  exclusiveVideoPosterExtension,
  exclusiveVideoUrlMax,
  normalizeMediaUrl,
  type ExclusiveVideoRecord,
} from "@/content/exclusive-videos";
import { createSupabaseAdmin } from "@/lib/supabase/client";
import { isTikTokShortUrl, resolveTikTokShortUrl } from "@/lib/tiktok";

export {
  exclusiveVideoDefaults,
  exclusiveVideoExtension,
  exclusiveVideoMax,
  exclusiveVideoPosterExtension,
  exclusiveVideoUrlMax,
  normalizeMediaUrl,
};
export type { ExclusiveVideoRecord };

const TABLE = "exclusive_videos";

const posterTypes: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

const videoTypes: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
};

type Row = {
  id: number;
  poster_url: string | null;
  poster_content_type: string | null;
  video_url: string | null;
  video_content_type: string | null;
  updated_at: string;
};

export type ExclusiveVideoSaveInput = {
  id: number | null;
  posterUrl: string;
  poster?: { bytes: Buffer; extension: string } | null;
  videoUrl: string;
  video?: { bytes: Buffer; extension: string } | null;
};

function decodeBytea(value: unknown): Buffer {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (value instanceof ArrayBuffer) return Buffer.from(value);
  const text = String(value);
  if (text.startsWith("\\x")) return Buffer.from(text.slice(2), "hex");
  return Buffer.from(text, "base64");
}

function toRecord(row: Row): ExclusiveVideoRecord {
  return {
    id: Number(row.id),
    posterUrl: String(row.poster_url ?? ""),
    hasPoster: Boolean(row.poster_content_type),
    videoUrl: String(row.video_url ?? ""),
    hasVideoFile: Boolean(row.video_content_type),
    updatedAt: String(row.updated_at ?? ""),
  };
}

async function fetchVideos(): Promise<ExclusiveVideoRecord[]> {
  if (!process.env.SUPABASE_SECRET_KEY) return [];
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(TABLE)
    .select(
      "id, poster_url, poster_content_type, video_url, video_content_type, updated_at",
    )
    .order("position", { ascending: true })
    .order("id", { ascending: true });

  if (error || !data) return [];
  return (data as Row[]).map(toRecord);
}

let seedPromise: Promise<void> | null = null;

/** Si no hay vídeos, deja los tres pósters actuales como filas editables. */
async function seedDefaultVideos(): Promise<void> {
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase.from(TABLE).select("id").limit(1);
  if (error || (data && data.length > 0)) return;

  await supabase.from(TABLE).insert(
    exclusiveVideoDefaults.map((item, index) => ({
      position: index,
      poster_url: item.posterUrl,
      video_url: item.videoUrl,
    })),
  );
}

export async function readExclusiveVideos(): Promise<ExclusiveVideoRecord[]> {
  const rows = await fetchVideos();
  if (rows.length > 0) return rows;
  if (!process.env.SUPABASE_SECRET_KEY) return rows;

  if (!seedPromise) {
    seedPromise = seedDefaultVideos()
      .catch(() => {
        /* Tabla ausente: la home conserva el carrusel estático. */
      })
      .finally(() => {
        seedPromise = null;
      });
  }
  await seedPromise;
  return fetchVideos();
}

/** Comprueba que la tabla exista y tenga las columnas esperadas. */
export async function exclusiveVideosReady(): Promise<boolean> {
  if (!process.env.SUPABASE_SECRET_KEY) return false;
  const supabase = createSupabaseAdmin();
  const { error } = await supabase
    .from(TABLE)
    .select("id, poster_url, video_url")
    .limit(1);
  return !error;
}

async function readFile(
  id: number,
  kind: "poster" | "video",
): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!process.env.SUPABASE_SECRET_KEY) return null;

  const columns =
    kind === "poster"
      ? "poster_content_type, poster"
      : "video_content_type, video";
  const typeColumn =
    kind === "poster" ? "poster_content_type" : "video_content_type";
  const dataColumn = kind === "poster" ? "poster" : "video";

  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(TABLE)
    .select(columns)
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  const row = data as Record<string, unknown>;
  const bytes = row[dataColumn];
  if (!bytes) return null;

  return {
    bytes: decodeBytea(bytes),
    contentType: String(row[typeColumn] ?? "application/octet-stream"),
  };
}

export function readExclusiveVideoPoster(id: number) {
  return readFile(id, "poster");
}

export function readExclusiveVideoFile(id: number) {
  return readFile(id, "video");
}

async function compactPositions(): Promise<void> {
  const rows = await fetchVideos();
  const supabase = createSupabaseAdmin();
  await Promise.all(
    rows.map((row, index) =>
      supabase.from(TABLE).update({ position: index }).eq("id", row.id),
    ),
  );
}

/** Crea o actualiza un vídeo. Devuelve el id resultante. */
export async function saveExclusiveVideo(
  input: ExclusiveVideoSaveInput,
): Promise<number> {
  if (!process.env.SUPABASE_SECRET_KEY) {
    throw new Error("Falta SUPABASE_SECRET_KEY.");
  }

  const supabase = createSupabaseAdmin();
  const posterUrl = normalizeMediaUrl(input.posterUrl);
  let videoUrl = normalizeMediaUrl(input.videoUrl);
  const poster = input.poster ?? null;
  const video = input.video ?? null;

  /* Los enlaces que copia la app de TikTok son cortos: se resuelven una vez,
     al guardar, para que la home reciba la URL canónica con el ID. */
  if (!video && videoUrl && isTikTokShortUrl(videoUrl)) {
    const resolved = await resolveTikTokShortUrl(videoUrl);
    if (!resolved) {
      throw new Error(
        "No se pudo resolver el enlace corto de TikTok. Abrí el vídeo en TikTok y copiá el enlace completo.",
      );
    }
    videoUrl = resolved;
  }

  const patch: Record<string, unknown> = {
    poster_url: posterUrl,
    video_url: videoUrl,
    updated_at: new Date().toISOString(),
  };

  if (poster) {
    patch.poster_content_type =
      posterTypes[poster.extension] ?? "image/webp";
    patch.poster = `\\x${poster.bytes.toString("hex")}`;
    patch.poster_url = "";
  } else if (posterUrl) {
    patch.poster_content_type = null;
    patch.poster = null;
  }

  if (video) {
    patch.video_content_type = videoTypes[video.extension] ?? "video/mp4";
    patch.video = `\\x${video.bytes.toString("hex")}`;
    patch.video_url = "";
  } else if (videoUrl) {
    patch.video_content_type = null;
    patch.video = null;
  }

  if (input.id) {
    const { error } = await supabase
      .from(TABLE)
      .update(patch)
      .eq("id", input.id);
    if (error) throw new Error(error.message);
    return input.id;
  }

  const existing = await fetchVideos();
  if (existing.length >= exclusiveVideoMax) {
    throw new Error(`Máximo ${exclusiveVideoMax} vídeos.`);
  }

  const { data, error } = await supabase
    .from(TABLE)
    .insert({ ...patch, position: existing.length })
    .select("id")
    .single();
  if (error) throw new Error(error.message);
  return Number(data.id);
}

export async function deleteExclusiveVideo(id: number): Promise<void> {
  const supabase = createSupabaseAdmin();
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (error) throw new Error(error.message);
  await compactPositions();
}

export async function moveExclusiveVideo(
  id: number,
  direction: "up" | "down",
): Promise<void> {
  const rows = await fetchVideos();
  const index = rows.findIndex((row) => row.id === id);
  if (index < 0) return;
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= rows.length) return;

  const swap = rows[index];
  const other = rows[target];
  if (!swap || !other) return;

  const supabase = createSupabaseAdmin();
  const [first, second] = await Promise.all([
    supabase.from(TABLE).update({ position: target }).eq("id", swap.id),
    supabase.from(TABLE).update({ position: index }).eq("id", other.id),
  ]);
  if (first.error) throw new Error(first.error.message);
  if (second.error) throw new Error(second.error.message);
}
