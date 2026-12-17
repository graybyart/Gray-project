import {
  promotionDescriptionMax,
  promotionExtension,
  promotionImageUrl,
  promotionMax,
  promotionTitleMax,
  type PromotionRecord,
} from "@/content/promotion";
import { createSupabaseAdmin } from "@/lib/supabase/client";
import {
  deleteMediaByUrl,
  isStoredMediaUrl,
  uploadMedia,
} from "@/lib/media-storage";

const TABLE = "promotions";

const contentTypes: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

type Row = {
  id: number;
  enabled: boolean | null;
  confetti: boolean | null;
  title: string | null;
  description: string | null;
  image_url: string | null;
  content_type: string | null;
  updated_at: string | null;
};

export type PromotionSaveInput = {
  id: number | null;
  enabled: boolean;
  confetti: boolean;
  title: string;
  description: string;
  imageUrl: string;
  image?: { bytes: Buffer; extension: string } | null;
};

function decodeBytea(value: unknown): Buffer {
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (value instanceof ArrayBuffer) return Buffer.from(value);
  const text = String(value);
  if (text.startsWith("\\x")) return Buffer.from(text.slice(2), "hex");
  return Buffer.from(text, "base64");
}

function toRecord(row: Row): PromotionRecord {
  return {
    id: Number(row.id),
    enabled: Boolean(row.enabled),
    confetti: Boolean(row.confetti),
    title: String(row.title ?? ""),
    description: String(row.description ?? ""),
    imageUrl: String(row.image_url ?? ""),
    hasImage: Boolean(row.content_type),
    updatedAt: String(row.updated_at ?? ""),
  };
}

async function fetchPromotions(): Promise<PromotionRecord[]> {
  if (!process.env.SUPABASE_SECRET_KEY) return [];
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(TABLE)
    .select("id, enabled, confetti, title, description, image_url, content_type, updated_at")
    .order("id", { ascending: true });

  if (error || !data) return [];
  return (data as Row[]).map(toRecord);
}

export async function readPromotions(): Promise<PromotionRecord[]> {
  return fetchPromotions();
}

export async function readPromotion(
  id: number,
): Promise<PromotionRecord | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(TABLE)
    .select("id, enabled, confetti, title, description, image_url, content_type, updated_at")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  return toRecord(data as Row);
}

/** URL directa de la imagen si ya está en Cloudinary (o es una URL manual). */
export async function readPromotionImageUrl(id: number): Promise<string | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(TABLE)
    .select("image_url")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return promotionImageUrl(String(data.image_url ?? ""));
}

export async function readPromotionImage(
  id: number,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(TABLE)
    .select("content_type, image")
    .eq("id", id)
    .maybeSingle();

  if (error || !data || !data.image) return null;
  return {
    bytes: decodeBytea(data.image),
    contentType: String(data.content_type ?? "application/octet-stream"),
  };
}

/** Elige una promoción activa al azar para el aviso de entrada. */
export async function pickRandomPromotion(): Promise<PromotionRecord | null> {
  const promos = (await fetchPromotions()).filter(
    (promo) => promo.enabled && (promo.hasImage || promotionImageUrl(promo.imageUrl)),
  );
  if (promos.length === 0) return null;
  return promos[Math.floor(Math.random() * promos.length)] ?? null;
}

/** Comprueba que la tabla exista y tenga la clave del servidor. */
export async function promotionsReady(): Promise<boolean> {
  if (!process.env.SUPABASE_SECRET_KEY) return false;
  const supabase = createSupabaseAdmin();
  const { error } = await supabase.from(TABLE).select("id").limit(1);
  return !error;
}

/** Crea o actualiza una promoción. Devuelve el id resultante. */
export async function savePromotion(
  input: PromotionSaveInput,
): Promise<number> {
  if (!process.env.SUPABASE_SECRET_KEY) {
    throw new Error("Falta SUPABASE_SECRET_KEY.");
  }

  const supabase = createSupabaseAdmin();
  const title = String(input.title ?? "").trim().slice(0, promotionTitleMax);
  const description = String(input.description ?? "")
    .trim()
    .slice(0, promotionDescriptionMax);
  const imageUrl = promotionImageUrl(input.imageUrl);
  const image = input.image ?? null;

  const patch: Record<string, unknown> = {
    enabled: input.enabled,
    confetti: input.confetti,
    title,
    description,
    image_url: imageUrl,
    updated_at: new Date().toISOString(),
  };

  let previousUrl: string | null = null;
  if (input.id) {
    const { data: current } = await supabase
      .from(TABLE)
      .select("image_url")
      .eq("id", input.id)
      .maybeSingle();
    previousUrl = current?.image_url ? String(current.image_url) : null;
  }

  let uploadedUrl: string | null = null;
  if (image) {
    const uploaded = await uploadMedia({
      bytes: image.bytes,
      contentType: contentTypes[image.extension] ?? "image/webp",
      extension: image.extension,
      folder: "promociones",
    });
    uploadedUrl = uploaded.url;
    patch.image_url = uploaded.url;
    patch.content_type = null;
    patch.image = null;
  } else if (imageUrl) {
    patch.content_type = null;
    patch.image = null;
  }

  if (input.id) {
    const { error } = await supabase
      .from(TABLE)
      .update(patch)
      .eq("id", input.id);
    if (error) {
      if (uploadedUrl) await deleteMediaByUrl(uploadedUrl);
      throw new Error(error.message);
    }
    if (
      uploadedUrl &&
      previousUrl &&
      previousUrl !== uploadedUrl &&
      isStoredMediaUrl(previousUrl)
    ) {
      await deleteMediaByUrl(previousUrl);
    }
    return input.id;
  }

  const existing = await fetchPromotions();
  if (existing.length >= promotionMax) {
    if (uploadedUrl) await deleteMediaByUrl(uploadedUrl);
    throw new Error(`Máximo ${promotionMax} promociones.`);
  }

  const { data, error } = await supabase
    .from(TABLE)
    .insert(patch)
    .select("id")
    .single();
  if (error) {
    if (uploadedUrl) await deleteMediaByUrl(uploadedUrl);
    throw new Error(error.message);
  }
  return Number(data.id);
}

/** Borra solo la imagen (archivo y URL) y mantiene el resto del aviso. */
export async function deletePromotionImage(id: number): Promise<void> {
  if (!process.env.SUPABASE_SECRET_KEY) {
    throw new Error("Falta SUPABASE_SECRET_KEY.");
  }

  const supabase = createSupabaseAdmin();
  const { data: current } = await supabase
    .from(TABLE)
    .select("image_url")
    .eq("id", id)
    .maybeSingle();
  const { error } = await supabase
    .from(TABLE)
    .update({
      image_url: "",
      image: null,
      content_type: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw new Error(error.message);
  if (current?.image_url) await deleteMediaByUrl(String(current.image_url));
}

export async function deletePromotion(id: number): Promise<void> {
  if (!process.env.SUPABASE_SECRET_KEY) {
    throw new Error("Falta SUPABASE_SECRET_KEY.");
  }

  const supabase = createSupabaseAdmin();
  const { data: current } = await supabase
    .from(TABLE)
    .select("image_url")
    .eq("id", id)
    .maybeSingle();
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (error) throw new Error(error.message);
  if (current?.image_url) await deleteMediaByUrl(String(current.image_url));
}

export { promotionExtension };
