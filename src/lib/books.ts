/**
 * Libros de la sección LIBROS y de sus páginas de detalle (Diseño 3).
 *
 * La tabla `landside_books` guarda la portada del carrusel y la ficha; la tabla
 * `book_media` guarda el carrusel del slide 1 y las dos piezas destacadas, que
 * pueden ser imagen o vídeo (subidos o por URL).
 */

import {
  bookCoverUrl,
  bookDefaults,
  bookDetailDefault,
  bookDetailMax,
  bookImageExtension,
  bookMax,
  bookMediaUrlMax,
  bookSlugFromTitle,
  bookTitleMax,
  bookTopicDefaults,
  bookTopicMax,
  bookUrlMax,
  bookVideoExtension,
  parseBookTopics,
  parseWhopPlanId,
  parseWhopPlanIds,
  serializeWhopPlanIds,
  type BookMediaItem,
  type BookMediaType,
  type BookRecord,
  type BookTopic,
} from "@/content/books";
import { unstable_cache } from "next/cache";
import { createSupabaseAdmin } from "@/lib/supabase/client";

export {
  bookCoverUrl,
  bookDefaults,
  bookDetailDefault,
  bookDetailMax,
  bookImageExtension,
  bookMax,
  bookMediaUrlMax,
  bookSlugFromTitle,
  bookTitleMax,
  bookTopicDefaults,
  bookTopicMax,
  bookUrlMax,
  bookVideoExtension,
  parseBookTopics,
  parseWhopPlanId,
  parseWhopPlanIds,
  serializeWhopPlanIds,
};
export type { BookMediaItem, BookMediaType, BookRecord, BookTopic };

const BOOKS = "landside_books";
const MEDIA = "book_media";

const contentTypes: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  mp4: "video/mp4",
  webm: "video/webm",
};

type BookRow = {
  id: number;
  slug: string | null;
  title: string;
  detail: string;
  detail_title: string | null;
  detail_subtitle: string | null;
  image_url: string | null;
  content_type: string | null;
  code: string | null;
  note: string | null;
  price: number | null;
  discount: number | null;
  vertical: boolean | null;
  topics: unknown;
  end_eyebrow: string | null;
  end_title: string | null;
  end_description: string | null;
  end_topics: unknown;
  end_price_ars: string | null;
  end_price_usd: string | null;
  end_buy_url_ars: string | null;
  end_buy_url_usd: string | null;
  /** Guarda los Plan ID de Whop ARS/USD en JSON; columna previa sin otro uso. */
  end_checkout_url: string | null;
  updated_at: string;
};

type MediaRow = {
  id: number;
  book_id: number;
  slot: string;
  topic_index: number | null;
  position: number;
  media_type: string;
  url: string | null;
  content_type: string | null;
  updated_at: string;
};

export type BookMediaSaveInput = {
  id: number | null;
  type: BookMediaType;
  url: string;
  file?: { bytes: Buffer; extension: string } | null;
};

export type BookSaveInput = {
  id: number | null;
  title: string;
  detail: string;
  detailTitle: string;
  detailSubtitle: string;
  imageUrl: string;
  topics: BookTopic[];
  gallery: BookMediaSaveInput[];
  feature1: BookMediaSaveInput | null;
  feature2: BookMediaSaveInput | null;
  topicImages: BookMediaSaveInput[][];
  endEyebrow: string;
  endTitle: string;
  endDescription: string;
  endTopics: string[];
  endPriceArs: string;
  endPriceUsd: string;
  endBuyUrlArs: string;
  endBuyUrlUsd: string;
  endWhopPlanIdArs: string;
  endWhopPlanIdUsd: string;
  endImage: BookMediaSaveInput | null;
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

function toMedia(row: MediaRow): BookMediaItem {
  const uploaded = Boolean(row.content_type);
  const url = String(row.url ?? "");
  return {
    id: Number(row.id),
    type: row.media_type === "video" ? "video" : "image",
    src: uploaded
      ? `/api/book-media/${row.id}?v=${encodeURIComponent(row.updated_at)}`
      : url,
    url: uploaded ? "" : url,
  };
}

function toRecord(
  row: BookRow,
  media: readonly MediaRow[],
): BookRecord {
  const gallery = media
    .filter((item) => item.slot === "gallery")
    .sort((a, b) => a.position - b.position)
    .map(toMedia);
  const feature = (slot: string) =>
    media.find((item) => item.slot === slot) ?? null;
  const feature1 = feature("feature1");
  const feature2 = feature("feature2");
  const endImage = feature("endImage");
  const whopPlanIds = parseWhopPlanIds(row.end_checkout_url) ?? {
    ars: "",
    usd: "",
  };

  const topics = parseBookTopics(row.topics);
  for (const item of media) {
    if (item.slot !== "topic") continue;
    const topic = topics[Number(item.topic_index ?? 0)];
    if (topic) topic.images.push(toMedia(item));
  }

  return {
    id: Number(row.id),
    slug: String(row.slug ?? ""),
    title: String(row.title ?? ""),
    detail: String(row.detail ?? ""),
    detailTitle: String(row.detail_title ?? ""),
    detailSubtitle: String(row.detail_subtitle ?? ""),
    imageUrl: String(row.image_url ?? ""),
    hasImage: Boolean(row.content_type),
    code: String(row.code ?? ""),
    note: String(row.note ?? ""),
    price: Number(row.price ?? 0),
    discount:
      row.discount === null || row.discount === undefined
        ? null
        : Number(row.discount),
    vertical: row.vertical !== false,
    topics,
    gallery,
    feature1: feature1 ? toMedia(feature1) : null,
    feature2: feature2 ? toMedia(feature2) : null,
    end: {
      eyebrow: String(row.end_eyebrow ?? ""),
      title: String(row.end_title ?? ""),
      description: String(row.end_description ?? ""),
      topics: Array.isArray(row.end_topics)
        ? row.end_topics.map((topic) => String(topic)).filter(Boolean)
        : [],
      priceArs: String(row.end_price_ars ?? ""),
      priceUsd: String(row.end_price_usd ?? ""),
      buyUrlArs: String(row.end_buy_url_ars ?? ""),
      buyUrlUsd: String(row.end_buy_url_usd ?? ""),
      whopPlanIdArs: whopPlanIds.ars,
      whopPlanIdUsd: whopPlanIds.usd,
      image: endImage ? toMedia(endImage) : null,
    },
    updatedAt: String(row.updated_at ?? ""),
  };
}

async function fetchBooks(): Promise<BookRecord[]> {
  if (!process.env.SUPABASE_SECRET_KEY) return [];
  const supabase = createSupabaseAdmin();
  const fullSelect =
    "id, slug, title, detail, detail_title, detail_subtitle, image_url, content_type, code, note, price, discount, vertical, topics, end_eyebrow, end_title, end_description, end_topics, end_price_ars, end_price_usd, end_buy_url_ars, end_buy_url_usd, end_checkout_url, updated_at";
  let response = await supabase
    .from(BOOKS)
    .select(fullSelect)
    .order("position", { ascending: true })
    .order("id", { ascending: true });

  /* Antes de aplicar la migración del slide 3, la tabla no tiene esas
     columnas: se sigue leyendo el resto para que la web no se rompa. */
  if (response.error) {
    const fallback = await supabase
      .from(BOOKS)
      .select(
        "id, slug, title, detail, detail_title, detail_subtitle, image_url, content_type, code, note, price, discount, vertical, topics, end_checkout_url, updated_at",
      )
      .order("position", { ascending: true })
      .order("id", { ascending: true });
    response = fallback as unknown as typeof response;
  }

  const { data, error } = response;
  if (error || !data) return [];
  const rows = data as BookRow[];
  if (rows.length === 0) return [];

  const { data: mediaData } = await supabase
    .from(MEDIA)
    .select(
      "id, book_id, slot, topic_index, position, media_type, url, content_type, updated_at",
    )
    .in(
      "book_id",
      rows.map((row) => row.id),
    )
    .order("position", { ascending: true });

  const media = (mediaData as MediaRow[] | null) ?? [];
  return rows.map((row) =>
    toRecord(
      row,
      media.filter((item) => Number(item.book_id) === Number(row.id)),
    ),
  );
}

let seedPromise: Promise<void> | null = null;

/** Si no hay libros, deja los nueve del carrusel como filas editables. */
async function seedDefaultBooks(): Promise<void> {
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase.from(BOOKS).select("id").limit(1);
  if (error || (data && data.length > 0)) return;

  await supabase.from(BOOKS).insert(
    bookDefaults.map((book, index) => ({
      position: index,
      slug: bookSlugFromTitle(book.title),
      title: book.title,
      detail: bookDetailDefault,
      image_url: book.imageUrl,
      code: book.code,
      note: book.note,
      price: book.price,
      discount: book.discount,
      vertical: book.vertical,
      topics: bookTopicDefaults,
    })),
  );
}

export async function readBooks(): Promise<BookRecord[]> {
  const rows = await fetchBooks();
  if (rows.length > 0) return rows;
  if (!process.env.SUPABASE_SECRET_KEY) return rows;

  if (!seedPromise) {
    seedPromise = seedDefaultBooks()
      .catch(() => {
        /* Tabla ausente: la home conserva el carrusel estático. */
      })
      .finally(() => {
        seedPromise = null;
      });
  }
  await seedPromise;
  return fetchBooks();
}

export async function readBookBySlug(
  slug: string,
): Promise<BookRecord | null> {
  if (!slug) return null;
  const books = await readBooks();
  return books.find((book) => book.slug === slug) ?? null;
}

/**
 * Lectura pública cacheada de la ficha. El panel sigue usando
 * `readBookBySlug` sin caché para ver el resultado recién guardado.
 */
export const readBookBySlugPublic = unstable_cache(
  async (slug: string) => readBookBySlug(slug),
  ["book-by-slug"],
  { revalidate: 120, tags: ["books"] },
);

/** Comprueba que las tablas existan y tengan las columnas esperadas. */
export async function booksReady(): Promise<boolean> {
  if (!process.env.SUPABASE_SECRET_KEY) return false;
  const supabase = createSupabaseAdmin();
  const [books, media] = await Promise.all([
    supabase
      .from(BOOKS)
      .select("id, image_url, topics, slug, detail_title, end_title")
      .limit(1),
    supabase.from(MEDIA).select("id").limit(1),
  ]);
  return !books.error && !media.error;
}

export async function readBookImage(
  id: number,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!process.env.SUPABASE_SECRET_KEY) return null;

  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(BOOKS)
    .select("content_type, image")
    .eq("id", id)
    .maybeSingle();

  if (error || !data || !data.image) return null;
  return {
    bytes: decodeBytea(data.image),
    contentType: String(data.content_type ?? "application/octet-stream"),
  };
}

export async function readBookMediaFile(
  id: number,
): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!process.env.SUPABASE_SECRET_KEY) return null;

  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(MEDIA)
    .select("content_type, bytes")
    .eq("id", id)
    .maybeSingle();

  if (error || !data || !data.bytes) return null;
  return {
    bytes: decodeBytea(data.bytes),
    contentType: String(data.content_type ?? "application/octet-stream"),
  };
}

async function compactPositions(): Promise<void> {
  const rows = await fetchBooks();
  const supabase = createSupabaseAdmin();
  await Promise.all(
    rows.map((row, index) =>
      supabase.from(BOOKS).update({ position: index }).eq("id", row.id),
    ),
  );
}

function mediaPatch(
  bookId: number,
  slot: string,
  position: number,
  item: BookMediaSaveInput,
  topicIndex = 0,
) {
  const patch: Record<string, unknown> = {
    book_id: bookId,
    slot,
    position,
    media_type: item.type,
    url: bookCoverUrl(item.url),
    updated_at: new Date().toISOString(),
  };
  if (slot === "topic") patch.topic_index = topicIndex;
  if (item.file) {
    patch.content_type =
      contentTypes[item.file.extension] ?? "application/octet-stream";
    patch.bytes = `\\x${item.file.bytes.toString("hex")}`;
    patch.url = "";
  } else if (item.url) {
    patch.content_type = null;
    patch.bytes = null;
  }
  return patch;
}

async function saveMedia(
  bookId: number,
  slot: "gallery" | "feature1" | "feature2" | "topic" | "endImage",
  items: readonly BookMediaSaveInput[],
  topicIndex = 0,
): Promise<void> {
  const supabase = createSupabaseAdmin();
  const query = supabase
    .from(MEDIA)
    .select("id")
    .eq("book_id", bookId)
    .eq("slot", slot);
  if (slot === "topic") query.eq("topic_index", topicIndex);
  const { data } = await query;
  const existing = ((data as { id: number }[] | null) ?? []).map((row) =>
    Number(row.id),
  );
  const keep = items
    .map((item) => item.id)
    .filter((id): id is number => typeof id === "number" && id > 0);
  const remove = existing.filter((id) => !keep.includes(id));
  if (remove.length > 0) {
    await supabase.from(MEDIA).delete().in("id", remove);
  }

  await Promise.all(
    items.map((item, index) => {
      const patch = mediaPatch(bookId, slot, index, item, topicIndex);
      return item.id
        ? supabase.from(MEDIA).update(patch).eq("id", item.id)
        : supabase.from(MEDIA).insert(patch);
    }),
  );
}

/** Crea o actualiza un libro. Devuelve el id y el slug público. */
export async function saveBook(
  input: BookSaveInput,
): Promise<{ id: number; slug: string }> {
  if (!process.env.SUPABASE_SECRET_KEY) {
    throw new Error("Falta SUPABASE_SECRET_KEY.");
  }

  const supabase = createSupabaseAdmin();
  const title = String(input.title ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, bookTitleMax);
  const detail = String(input.detail ?? "").trim().slice(0, bookDetailMax);
  const detailTitle = String(input.detailTitle ?? "")
    .trim()
    .slice(0, 90);
  const detailSubtitle = String(input.detailSubtitle ?? "")
    .trim()
    .slice(0, 400);
  const imageUrl = bookCoverUrl(input.imageUrl);
  const topics = parseBookTopics(input.topics);
  const image = input.image ?? null;
  const endTopics = input.endTopics
    .map((topic) => topic.replace(/\s+/g, " ").trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, 40);
  const endCheckout = serializeWhopPlanIds(
    input.endWhopPlanIdArs,
    input.endWhopPlanIdUsd,
  );
  if (endCheckout === null) {
    throw new Error("Los Plan ID de Whop deben contener plan_…");
  }

  const patch: Record<string, unknown> = {
    title,
    detail,
    detail_title: detailTitle,
    detail_subtitle: detailSubtitle,
    image_url: imageUrl,
    topics,
    end_eyebrow: String(input.endEyebrow ?? "").trim().slice(0, 90),
    end_title: String(input.endTitle ?? "").trim().slice(0, 90),
    end_description: String(input.endDescription ?? "")
      .trim()
      .slice(0, 800),
    end_topics: endTopics,
    end_price_ars: String(input.endPriceArs ?? "").trim().slice(0, 40),
    end_price_usd: String(input.endPriceUsd ?? "").trim().slice(0, 40),
    end_buy_url_ars: String(input.endBuyUrlArs ?? "").trim().slice(0, bookUrlMax),
    end_buy_url_usd: String(input.endBuyUrlUsd ?? "").trim().slice(0, bookUrlMax),
    end_checkout_url: endCheckout,
    updated_at: new Date().toISOString(),
  };

  if (image) {
    patch.content_type = contentTypes[image.extension] ?? "image/webp";
    patch.image = `\\x${image.bytes.toString("hex")}`;
    patch.image_url = "";
  } else if (imageUrl) {
    patch.content_type = null;
    patch.image = null;
  }

  let bookId: number;
  let slug: string;

  if (input.id) {
    bookId = input.id;
    const { data, error } = await supabase
      .from(BOOKS)
      .update(patch)
      .eq("id", bookId)
      .select("slug")
      .single();
    if (error) throw new Error(error.message);
    slug = String(data.slug ?? "");
  } else {
    const existing = await fetchBooks();
    if (existing.length >= bookMax) {
      throw new Error(`Máximo ${bookMax} libros.`);
    }
    const base = bookSlugFromTitle(title);
    let candidate = base;
    let suffix = 2;
    while (existing.some((book) => book.slug === candidate)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }
    const { data, error } = await supabase
      .from(BOOKS)
      .insert({ ...patch, slug: candidate, position: existing.length })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    bookId = Number(data.id);
    slug = candidate;
  }

  await saveMedia(bookId, "gallery", input.gallery.slice(0, 8));
  await saveMedia(
    bookId,
    "feature1",
    input.feature1 ? [input.feature1] : [],
  );
  await saveMedia(
    bookId,
    "feature2",
    input.feature2 ? [input.feature2] : [],
  );
  await saveMedia(
    bookId,
    "endImage",
    input.endImage ? [input.endImage] : [],
  );

  await Promise.all(
    topics.map((_, index) =>
      saveMedia(bookId, "topic", input.topicImages[index] ?? [], index),
    ),
  );
  await supabase
    .from(MEDIA)
    .delete()
    .eq("book_id", bookId)
    .eq("slot", "topic")
    .gte("topic_index", topics.length);

  return { id: bookId, slug };
}

export async function deleteBook(id: number): Promise<void> {
  const supabase = createSupabaseAdmin();
  await supabase.from(MEDIA).delete().eq("book_id", id);
  const { error } = await supabase.from(BOOKS).delete().eq("id", id);
  if (error) throw new Error(error.message);
  await compactPositions();
}

export async function moveBook(
  id: number,
  direction: "up" | "down",
): Promise<void> {
  const rows = await fetchBooks();
  const index = rows.findIndex((row) => row.id === id);
  if (index < 0) return;
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= rows.length) return;

  const swap = rows[index];
  const other = rows[target];
  if (!swap || !other) return;

  const supabase = createSupabaseAdmin();
  const [first, second] = await Promise.all([
    supabase.from(BOOKS).update({ position: target }).eq("id", swap.id),
    supabase.from(BOOKS).update({ position: index }).eq("id", other.id),
  ]);
  if (first.error) throw new Error(first.error.message);
  if (second.error) throw new Error(second.error.message);
}
