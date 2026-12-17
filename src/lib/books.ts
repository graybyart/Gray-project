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
  bookSeoDescriptionMax,
  bookSeoTitleMax,
  bookSlugFromTitle,
  bookSlugMax,
  normalizeBookSlug,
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
import {
  deleteMediaByUrl,
  isStoredMediaUrl,
  uploadMedia,
} from "@/lib/media-storage";
import { uniqueSlug } from "@/lib/slug";

export {
  bookCoverUrl,
  bookDefaults,
  bookDetailDefault,
  bookDetailMax,
  bookImageExtension,
  bookMax,
  bookMediaUrlMax,
  bookSeoDescriptionMax,
  bookSeoTitleMax,
  bookSlugFromTitle,
  bookSlugMax,
  normalizeBookSlug,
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
  previous_slugs?: unknown;
  title: string;
  detail: string;
  detail_title: string | null;
  detail_subtitle: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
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
  slug: string;
  title: string;
  detail: string;
  detailTitle: string;
  detailSubtitle: string;
  seoTitle: string;
  seoDescription: string;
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

function parsePreviousSlugs(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const slugs: string[] = [];
  for (const item of value) {
    const slug = normalizeBookSlug(item);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    slugs.push(slug);
    if (slugs.length >= 20) break;
  }
  return slugs;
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
    previousSlugs: parsePreviousSlugs(row.previous_slugs),
    title: String(row.title ?? ""),
    detail: String(row.detail ?? ""),
    detailTitle: String(row.detail_title ?? ""),
    detailSubtitle: String(row.detail_subtitle ?? ""),
    seoTitle: String(row.seo_title ?? ""),
    seoDescription: String(row.seo_description ?? ""),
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
    "id, slug, title, detail, detail_title, detail_subtitle, seo_title, seo_description, image_url, content_type, code, note, price, discount, vertical, topics, end_eyebrow, end_title, end_description, end_topics, end_price_ars, end_price_usd, end_buy_url_ars, end_buy_url_usd, end_checkout_url, updated_at";
  const fullSelectWithPrev = `${fullSelect}, previous_slugs`;
  const legacySelect =
    "id, slug, title, detail, detail_title, detail_subtitle, image_url, content_type, code, note, price, discount, vertical, topics, end_eyebrow, end_title, end_description, end_topics, end_price_ars, end_price_usd, end_buy_url_ars, end_buy_url_usd, end_checkout_url, updated_at";
  const baseSelect =
    "id, slug, title, detail, detail_title, detail_subtitle, image_url, content_type, code, note, price, discount, vertical, topics, end_checkout_url, updated_at";

  /* Antes de aplicar las migraciones (slug anterior, SEO o slide 3), la tabla
     no tiene esas columnas: se sigue leyendo el resto para que la web no se
     rompa. */
  let response = await supabase
    .from(BOOKS)
    .select(fullSelectWithPrev)
    .order("position", { ascending: true })
    .order("id", { ascending: true });
  if (response.error) {
    response = (await supabase
      .from(BOOKS)
      .select(fullSelect)
      .order("position", { ascending: true })
      .order("id", { ascending: true })) as unknown as typeof response;
  }
  if (response.error) {
    response = (await supabase
      .from(BOOKS)
      .select(legacySelect)
      .order("position", { ascending: true })
      .order("id", { ascending: true })) as unknown as typeof response;
  }
  if (response.error) {
    response = (await supabase
      .from(BOOKS)
      .select(baseSelect)
      .order("position", { ascending: true })
      .order("id", { ascending: true })) as unknown as typeof response;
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
  const key = normalizeBookSlug(slug);
  if (!key) return null;
  const books = await readBooks();
  return (
    books.find((book) => normalizeBookSlug(book.slug) === key) ?? null
  );
}

/**
 * Si el enlace pedido era un slug anterior de un libro, devuelve el slug
 * actual para redirigir la visita a la ficha vigente.
 */
export async function readBookSlugTarget(
  slug: string,
): Promise<string | null> {
  const key = normalizeBookSlug(slug);
  if (!key) return null;
  const books = await readBooks();
  const book = books.find((item) =>
    (item.previousSlugs ?? []).includes(key),
  );
  return book?.slug ?? null;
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

export const readBookSlugTargetPublic = unstable_cache(
  async (slug: string) => readBookSlugTarget(slug),
  ["book-slug-target"],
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

/** URL directa de la portada si ya está en Cloudinary (o es una URL manual). */
export async function readBookImageUrl(id: number): Promise<string | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(BOOKS)
    .select("image_url")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return bookCoverUrl(String(data.image_url ?? "")) || null;
}

/** URL directa de un medio de libro si ya está en Cloudinary (o es una URL manual). */
export async function readBookMediaUrl(id: number): Promise<string | null> {
  if (!Number.isInteger(id) || id <= 0) return null;
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  const supabase = createSupabaseAdmin();
  const { data, error } = await supabase
    .from(MEDIA)
    .select("url")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return bookCoverUrl(String(data.url ?? "")) || null;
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

async function mediaPatch(
  bookId: number,
  slot: string,
  position: number,
  item: BookMediaSaveInput,
  topicIndex = 0,
): Promise<Record<string, unknown>> {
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
    const uploaded = await uploadMedia({
      bytes: item.file.bytes,
      contentType:
        contentTypes[item.file.extension] ?? "application/octet-stream",
      extension: item.file.extension,
      folder: `libros/${bookId}/${slot}`,
    });
    patch.content_type = null;
    patch.bytes = null;
    patch.url = uploaded.url;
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
    .select("id, url, content_type")
    .eq("book_id", bookId)
    .eq("slot", slot);
  if (slot === "topic") query.eq("topic_index", topicIndex);
  const { data } = await query;
  const existingRows = ((data as { id: number; url: string | null; content_type: string | null }[] | null) ?? []);
  const existing = existingRows.map((row) => Number(row.id));
  const previousUrlById = new Map<number, string>();
  for (const row of existingRows) {
    if (row.content_type === null && row.url) {
      previousUrlById.set(Number(row.id), String(row.url));
    }
  }
  const keep = items
    .map((item) => item.id)
    .filter((id): id is number => typeof id === "number" && id > 0);
  const remove = existing.filter((id) => !keep.includes(id));
  if (remove.length > 0) {
    await supabase.from(MEDIA).delete().in("id", remove);
    for (const id of remove) {
      const oldUrl = previousUrlById.get(id);
      if (oldUrl && isStoredMediaUrl(oldUrl)) await deleteMediaByUrl(oldUrl);
    }
  }

  await Promise.all(
    items.map(async (item, index) => {
      const patch = await mediaPatch(bookId, slot, index, item, topicIndex);
      if (item.id) {
        const { error } = await supabase
          .from(MEDIA)
          .update(patch)
          .eq("id", item.id);
        if (error) {
          if (item.file) await deleteMediaByUrl(String(patch.url ?? ""));
          throw new Error(error.message);
        }
        const previousUrl = previousUrlById.get(item.id);
        if (
          item.file &&
          previousUrl &&
          previousUrl !== patch.url &&
          isStoredMediaUrl(previousUrl)
        ) {
          await deleteMediaByUrl(previousUrl);
        }
      } else {
        const { error } = await supabase.from(MEDIA).insert(patch);
        if (error) {
          if (item.file) await deleteMediaByUrl(String(patch.url ?? ""));
          throw new Error(error.message);
        }
      }
    }),
  );
}

/** Crea o actualiza un libro. Devuelve el id y el slug público. */
export async function saveBook(
  input: BookSaveInput,
): Promise<{ id: number; slug: string; previousSlug?: string }> {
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
  const seoTitle = String(input.seoTitle ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  const seoDescription = String(input.seoDescription ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 320);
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
    seo_title: seoTitle,
    seo_description: seoDescription,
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

  let uploadedCoverUrl: string | null = null;
  if (image) {
    const uploaded = await uploadMedia({
      bytes: image.bytes,
      contentType: contentTypes[image.extension] ?? "image/webp",
      extension: image.extension,
      folder: "libros/portadas",
    });
    uploadedCoverUrl = uploaded.url;
    patch.content_type = null;
    patch.image = null;
    patch.image_url = uploaded.url;
  } else if (imageUrl) {
    patch.content_type = null;
    patch.image = null;
  }

  let previousCoverUrl: string | null = null;
  if (input.id) {
    const { data: current } = await supabase
      .from(BOOKS)
      .select("image_url, content_type")
      .eq("id", input.id)
      .maybeSingle();
    if (current && current.content_type === null && current.image_url) {
      previousCoverUrl = String(current.image_url);
    }
  }

  let bookId: number;
  let slug: string;
  let previousSlug: string | undefined;
  const requestedSlug = normalizeBookSlug(input.slug);

  const stripUnsupportedColumns = (
    value: Record<string, unknown>,
    message: string,
  ) => {
    const legacy = { ...value };
    if (/seo_title|seo_description/i.test(message)) {
      delete legacy.seo_title;
      delete legacy.seo_description;
    }
    if (/previous_slugs/i.test(message)) delete legacy.previous_slugs;
    return legacy;
  };
  const canRetry = (message: string) =>
    /seo_title|seo_description|previous_slugs/i.test(message);
  const duplicateMessage = (message: string) =>
    /duplicate|unique/i.test(message)
      ? "Ese enlace (slug) ya está en uso."
      : message;

  const existing = await fetchBooks();
  const takenByOthers = (bookId: number | null) =>
    existing
      .filter((book) => book.id !== bookId)
      .flatMap((book) => [book.slug, ...(book.previousSlugs ?? [])])
      .map((item) => normalizeBookSlug(item))
      .filter(Boolean);

  if (input.id) {
    bookId = input.id;
    const current = existing.find((book) => book.id === bookId);
    const currentSlug =
      normalizeBookSlug(current?.slug) || bookSlugFromTitle(title);
    const nextSlug = requestedSlug || currentSlug;
    if (takenByOthers(bookId).includes(nextSlug)) {
      throw new Error("Ese enlace (slug) ya está en uso.");
    }

    const changed = nextSlug !== currentSlug;
    const previous = [
      ...(changed && currentSlug ? [currentSlug] : []),
      ...(current?.previousSlugs ?? []),
    ]
      .map((item) => normalizeBookSlug(item))
      .filter(
        (item, index, list) =>
          Boolean(item) && item !== nextSlug && list.indexOf(item) === index,
      )
      .slice(0, 20);
    if (changed) previousSlug = currentSlug || undefined;

    let payload: Record<string, unknown> = { ...patch, slug: nextSlug };
    if (changed) payload.previous_slugs = previous;

    let response = await supabase
      .from(BOOKS)
      .update(payload)
      .eq("id", bookId)
      .select("slug")
      .single();
    for (let attempt = 0; response.error && attempt < 2; attempt += 1) {
      if (!canRetry(response.error.message)) break;
      payload = stripUnsupportedColumns(payload, response.error.message);
      response = await supabase
        .from(BOOKS)
        .update(payload)
        .eq("id", bookId)
        .select("slug")
        .single();
    }
    if (response.error) {
      if (uploadedCoverUrl) await deleteMediaByUrl(uploadedCoverUrl);
      throw new Error(duplicateMessage(response.error.message));
    }
    slug = String(response.data.slug ?? nextSlug);
  } else {
    if (existing.length >= bookMax) {
      if (uploadedCoverUrl) await deleteMediaByUrl(uploadedCoverUrl);
      throw new Error(`Máximo ${bookMax} libros.`);
    }
    const explicit = Boolean(requestedSlug);
    const base = requestedSlug || bookSlugFromTitle(title);
    const taken = takenByOthers(null);
    if (explicit && taken.includes(base)) {
      if (uploadedCoverUrl) await deleteMediaByUrl(uploadedCoverUrl);
      throw new Error("Ese enlace (slug) ya está en uso.");
    }
    const candidate = explicit ? base : uniqueSlug(base, taken, bookSlugMax);
    const insertPayload: Record<string, unknown> = {
      ...patch,
      slug: candidate,
      position: existing.length,
    };
    let response = await supabase
      .from(BOOKS)
      .insert(insertPayload)
      .select("id")
      .single();
    if (response.error && canRetry(response.error.message)) {
      response = await supabase
        .from(BOOKS)
        .insert(stripUnsupportedColumns(insertPayload, response.error.message))
        .select("id")
        .single();
    }
    if (response.error) {
      if (uploadedCoverUrl) await deleteMediaByUrl(uploadedCoverUrl);
      throw new Error(duplicateMessage(response.error.message));
    }
    bookId = Number(response.data.id);
    slug = candidate;
  }

  if (
    uploadedCoverUrl &&
    previousCoverUrl &&
    previousCoverUrl !== uploadedCoverUrl &&
    isStoredMediaUrl(previousCoverUrl)
  ) {
    await deleteMediaByUrl(previousCoverUrl);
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

  return { id: bookId, slug, previousSlug };
}

export async function deleteBook(id: number): Promise<void> {
  const supabase = createSupabaseAdmin();
  const [media, book] = await Promise.all([
    supabase.from(MEDIA).select("url, content_type").eq("book_id", id),
    supabase.from(BOOKS).select("image_url, content_type").eq("id", id).maybeSingle(),
  ]);
  await supabase.from(MEDIA).delete().eq("book_id", id);
  const { error } = await supabase.from(BOOKS).delete().eq("id", id);
  if (error) throw new Error(error.message);
  for (const row of (media.data as { url: string | null; content_type: string | null }[] | null) ?? []) {
    if (row.content_type === null && row.url) await deleteMediaByUrl(String(row.url));
  }
  if (book.data && book.data.content_type === null && book.data.image_url) {
    await deleteMediaByUrl(String(book.data.image_url));
  }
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
