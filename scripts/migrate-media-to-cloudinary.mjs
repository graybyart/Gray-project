#!/usr/bin/env node
/**
 * Migra los medios que estaban como binarios en Supabase a Cloudinary y deja
 * las columnas URL apuntando directo al CDN. También reescribe las imágenes
 * del cuerpo de los recursos (`/api/resource-asset/<id>` → URL pública).
 *
 * Requisitos:
 *   1. Haber ejecutado `supabase/media_storage.sql` en Supabase.
 *   2. Variables en `.env.local` (o en el entorno):
 *      - NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY
 *      - CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
 *
 * Uso:
 *   node --env-file=.env.local scripts/migrate-media-to-cloudinary.mjs
 *   node --env-file=.env.local scripts/migrate-media-to-cloudinary.mjs --dry-run
 *
 * Es idempotente: las filas que ya tienen URL en Cloudinary se saltan.
 */

import { createClient } from "@supabase/supabase-js";

const DRY_RUN = process.argv.includes("--dry-run");

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_SECRET_KEY;
if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error(
    "Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY. Usa --env-file=.env.local.",
  );
  process.exit(1);
}

const CLOUDINARY_CLOUD = process.env.CLOUDINARY_CLOUD_NAME?.trim();
const CLOUDINARY_KEY = process.env.CLOUDINARY_API_KEY?.trim();
const CLOUDINARY_SECRET = process.env.CLOUDINARY_API_SECRET?.trim();
if (!CLOUDINARY_CLOUD || !CLOUDINARY_KEY || !CLOUDINARY_SECRET) {
  console.error(
    "Faltan CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY o CLOUDINARY_API_SECRET. Usa --env-file=.env.local.",
  );
  process.exit(1);
}
const CLOUDINARY_AUTH = `Basic ${Buffer.from(
  `${CLOUDINARY_KEY}:${CLOUDINARY_SECRET}`,
).toString("base64")}`;
const PUBLIC_BASE = `https://res.cloudinary.com/${CLOUDINARY_CLOUD}/`;

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const MIME_EXT = {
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
  "application/pdf": "pdf",
};

function extensionFor(contentType, fallback = "bin") {
  const type = String(contentType || "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (MIME_EXT[type]) return MIME_EXT[type];
  const sub = type.split("/")[1]?.replace(/[^a-z0-9]+/g, "") ?? "";
  return sub.slice(0, 8) || fallback;
}

function decodeBytea(value) {
  if (!value) return null;
  if (Buffer.isBuffer(value)) return value;
  if (value instanceof Uint8Array) return Buffer.from(value);
  if (value instanceof ArrayBuffer) return Buffer.from(value);
  if (typeof value === "object" && value.type === "Buffer" && Array.isArray(value.data)) {
    return Buffer.from(value.data);
  }
  const text = String(value);
  if (text.startsWith("\\x")) return Buffer.from(text.slice(2), "hex");
  return Buffer.from(text, "base64");
}

function safeSegment(value, fallback) {
  const clean = String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return clean || fallback;
}

function isRasterImage(contentType) {
  return /^image\/(jpeg|jpg|png|webp|avif|gif|bmp|tiff)$/i.test(
    String(contentType || "").split(";")[0]?.trim() ?? "",
  );
}

async function uploadBytes(bytes, { folder, contentType, filename }) {
  const id = crypto.randomUUID();
  const ext = extensionFor(contentType, "bin");
  const safeFolder = `grayby/${String(folder || "media")
    .split("/")
    .map((part) => safeSegment(part, "media"))
    .filter(Boolean)
    .join("/")}`;
  const isImage = String(contentType || "").startsWith("image/");
  const isVideo = String(contentType || "").startsWith("video/");
  const resourceType = isImage ? "image" : isVideo ? "video" : "raw";

  if (DRY_RUN) {
    console.log(
      `  [dry-run] subir ${safeFolder}/${id}.${ext} (${bytes.byteLength} B, ${contentType})`,
    );
    return {
      url: `${PUBLIC_BASE}${resourceType}/upload/${safeFolder}/${id}.${ext}`,
      key: `${safeFolder}/${id}.${ext}`,
    };
  }

  const form = new FormData();
  form.append(
    "file",
    new Blob([new Uint8Array(bytes)], {
      type: contentType || "application/octet-stream",
    }),
    `${id}.${ext}`,
  );
  form.append("folder", safeFolder);
  form.append("public_id", resourceType === "raw" ? `${id}.${ext}` : id);
  form.append("overwrite", "false");
  if (filename && resourceType === "raw") {
    form.append("context", `filename=${String(filename).replace(/[|/\\]/g, "-")}`);
  }

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CLOUD)}/${resourceType}/upload`,
    {
      method: "POST",
      headers: { Authorization: CLOUDINARY_AUTH },
      body: form,
    },
  );
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.secure_url) {
    throw new Error(
      `No se pudo subir ${safeFolder}/${id}.${ext}: ${
        payload?.error?.message || response.statusText
      }`,
    );
  }
  let url = String(payload.secure_url);
  if (isRasterImage(contentType)) {
    url = url.replace("/upload/", "/upload/f_auto,q_auto/");
  }
  return { url, key: String(payload.public_id ?? `${safeFolder}/${id}`) };
}

async function selectAll(table, columns) {
  const { data, error } = await supabase.from(table).select(columns);
  if (error) {
    if (/does not exist|schema cache|relation/i.test(error.message)) return null;
    throw new Error(`${table}: ${error.message}`);
  }
  return data ?? [];
}

function isHttpUrl(value) {
  return /^https?:\/\//i.test(String(value || "").trim());
}

async function migrateSimpleTable({
  table,
  textColumn,
  binaryColumn,
  typeColumn,
  urlColumn,
  folder,
  label,
}) {
  const columns = [textColumn, binaryColumn, typeColumn, urlColumn]
    .filter(Boolean)
    .join(", ");
  const rows = await selectAll(table, columns);
  if (rows === null) {
    console.log(`- ${label}: tabla inexistente, se omite.`);
    return;
  }
  let moved = 0;
  for (const row of rows) {
    const raw = row[binaryColumn];
    const currentUrl = urlColumn ? String(row[urlColumn] ?? "") : "";
    if (!raw) continue;
    if (urlColumn && isHttpUrl(currentUrl) && currentUrl.startsWith(PUBLIC_BASE)) continue;
    const bytes = decodeBytea(raw);
    if (!bytes || bytes.byteLength === 0) continue;
    const contentType = String(row[typeColumn] ?? "application/octet-stream");
    const keyPart = safeSegment(String(row[textColumn] ?? "item"), "item");
    const uploaded = await uploadBytes(bytes, {
      folder: `${folder}/${keyPart}`,
      contentType,
    });
    const patch = {
      [binaryColumn]: null,
      [urlColumn]: uploaded.url,
    };
    if (typeColumn) patch[typeColumn] = null;
    if (!DRY_RUN) {
      const { error } = await supabase
        .from(table)
        .update(patch)
        .eq(textColumn, row[textColumn]);
      if (error) throw new Error(`${table} (${row[textColumn]}): ${error.message}`);
    }
    moved += 1;
    console.log(`  ${label}: ${row[textColumn]} → ${uploaded.url}`);
  }
  console.log(`- ${label}: ${moved} migrados.`);
}

async function migrateMediaUrlTable({
  table,
  keyColumn,
  typeColumn,
  binaryColumn,
  urlColumn,
  folder,
  label,
}) {
  const rows = await selectAll(
    table,
    `${keyColumn}, ${typeColumn}, ${binaryColumn}, ${urlColumn}`,
  );
  if (rows === null) {
    console.log(`- ${label}: tabla inexistente, se omite.`);
    return;
  }
  let moved = 0;
  for (const row of rows) {
    const raw = row[binaryColumn];
    if (!raw) continue;
    const currentUrl = String(row[urlColumn] ?? "");
    if (isHttpUrl(currentUrl)) continue;
    const bytes = decodeBytea(raw);
    if (!bytes || bytes.byteLength === 0) continue;
    const contentType = String(row[typeColumn] ?? "application/octet-stream");
    const keyPart = safeSegment(String(row[keyColumn] ?? "item"), "item");
    const uploaded = await uploadBytes(bytes, {
      folder: `${folder}/${keyPart}`,
      contentType,
    });
    if (!DRY_RUN) {
      const { error } = await supabase
        .from(table)
        .update({ [binaryColumn]: null, [urlColumn]: uploaded.url })
        .eq(keyColumn, row[keyColumn]);
      if (error) throw new Error(`${table} (${row[keyColumn]}): ${error.message}`);
    }
    moved += 1;
    console.log(`  ${label}: ${row[keyColumn]} → ${uploaded.url}`);
  }
  console.log(`- ${label}: ${moved} migrados.`);
}

async function migrateHomeHero() {
  const columns = "slot, content_type, image, media_url";
  let rows;
  try {
    rows = await selectAll("home_hero", columns);
  } catch (error) {
    throw error;
  }
  if (rows === null) {
    console.log("- Hero: tabla inexistente, se omite.");
    return;
  }
  if (
    rows.length === 0 &&
    (await selectAll("home_hero", "slot, content_type, image")) === null
  ) {
    return;
  }
  // Si media_url no existe, la consulta anterior ya falló con error claro.
  let moved = 0;
  for (const row of rows) {
    if (!row.image) continue;
    const bytes = decodeBytea(row.image);
    if (!bytes || bytes.byteLength === 0) continue;
    const contentType = String(row.content_type ?? "application/octet-stream");
    const uploaded = await uploadBytes(bytes, {
      folder: `hero/${safeSegment(row.slot, "slot")}`,
      contentType,
    });
    if (!DRY_RUN) {
      const { error } = await supabase
        .from("home_hero")
        .update({ image: null, media_url: uploaded.url })
        .eq("slot", row.slot);
      if (error) throw new Error(`home_hero (${row.slot}): ${error.message}`);
    }
    moved += 1;
    console.log(`  Hero: ${row.slot} → ${uploaded.url}`);
  }
  console.log(`- Hero: ${moved} migrados.`);
}

async function migrateBooks() {
  // Portadas
  const books = await selectAll(
    "landside_books",
    "id, image_url, content_type, image",
  );
  if (books === null) {
    console.log("- Libros: tabla inexistente, se omite.");
  } else {
    let moved = 0;
    for (const row of books) {
      if (!row.image || !row.content_type) continue;
      const bytes = decodeBytea(row.image);
      if (!bytes || bytes.byteLength === 0) continue;
      const uploaded = await uploadBytes(bytes, {
        folder: "libros/portadas",
        contentType: String(row.content_type),
      });
      if (!DRY_RUN) {
        const { error } = await supabase
          .from("landside_books")
          .update({ image: null, content_type: null, image_url: uploaded.url })
          .eq("id", row.id);
        if (error) throw new Error(`landside_books (${row.id}): ${error.message}`);
      }
      moved += 1;
      console.log(`  Libro ${row.id} portada → ${uploaded.url}`);
    }
    console.log(`- Libros (portadas): ${moved} migrados.`);
  }

  // Multimedia de libros
  const media = await selectAll(
    "book_media",
    "id, book_id, slot, content_type, bytes, url",
  );
  if (media === null) {
    console.log("- Libros (medios): tabla inexistente, se omite.");
    return;
  }
  let moved = 0;
  for (const row of media) {
    if (!row.bytes || !row.content_type) continue;
    const bytes = decodeBytea(row.bytes);
    if (!bytes || bytes.byteLength === 0) continue;
    const uploaded = await uploadBytes(bytes, {
      folder: `libros/${safeSegment(String(row.book_id), "libro")}/${safeSegment(String(row.slot), "media")}`,
      contentType: String(row.content_type),
    });
    if (!DRY_RUN) {
      const { error } = await supabase
        .from("book_media")
        .update({ bytes: null, content_type: null, url: uploaded.url })
        .eq("id", row.id);
      if (error) throw new Error(`book_media (${row.id}): ${error.message}`);
    }
    moved += 1;
    console.log(`  Libro ${row.book_id} ${row.slot} #${row.id} → ${uploaded.url}`);
  }
  console.log(`- Libros (medios): ${moved} migrados.`);
}

async function migrateVideos() {
  const rows = await selectAll(
    "exclusive_videos",
    "id, poster_url, poster_content_type, poster, video_url, video_content_type, video",
  );
  if (rows === null) {
    console.log("- Vídeos: tabla inexistente, se omite.");
    return;
  }
  let movedPosters = 0;
  let movedVideos = 0;
  for (const row of rows) {
    const patch = {};
    if (row.poster && row.poster_content_type) {
      const bytes = decodeBytea(row.poster);
      if (bytes?.byteLength) {
        const uploaded = await uploadBytes(bytes, {
          folder: "videos/posteres",
          contentType: String(row.poster_content_type),
        });
        patch.poster = null;
        patch.poster_content_type = null;
        patch.poster_url = uploaded.url;
        movedPosters += 1;
        console.log(`  Vídeo ${row.id} póster → ${uploaded.url}`);
      }
    }
    if (row.video && row.video_content_type) {
      const bytes = decodeBytea(row.video);
      if (bytes?.byteLength) {
        const uploaded = await uploadBytes(bytes, {
          folder: "videos/archivos",
          contentType: String(row.video_content_type),
        });
        patch.video = null;
        patch.video_content_type = null;
        patch.video_url = uploaded.url;
        movedVideos += 1;
        console.log(`  Vídeo ${row.id} archivo → ${uploaded.url}`);
      }
    }
    if (Object.keys(patch).length > 0 && !DRY_RUN) {
      const { error } = await supabase
        .from("exclusive_videos")
        .update(patch)
        .eq("id", row.id);
      if (error) throw new Error(`exclusive_videos (${row.id}): ${error.message}`);
    }
  }
  console.log(`- Vídeos: ${movedPosters} pósters, ${movedVideos} archivos.`);
}

async function migrateResources() {
  const resources = await selectAll(
    "resources",
    "id, slug, body, cover_url, cover_content_type, cover_image",
  );
  let coverUpdates = 0;
  if (resources === null) {
    console.log("- Recursos: tabla inexistente, se omite.");
  } else {
    for (const row of resources) {
      if (!row.cover_image || !row.cover_content_type) continue;
      const bytes = decodeBytea(row.cover_image);
      if (!bytes || bytes.byteLength === 0) continue;
      const uploaded = await uploadBytes(bytes, {
        folder: "recursos/portadas",
        contentType: String(row.cover_content_type),
      });
      if (!DRY_RUN) {
        const { error } = await supabase
          .from("resources")
          .update({
            cover_image: null,
            cover_content_type: null,
            cover_url: uploaded.url,
          })
          .eq("id", row.id);
        if (error) throw new Error(`resources (${row.id}): ${error.message}`);
      }
      coverUpdates += 1;
      console.log(`  Recurso ${row.id} portada → ${uploaded.url}`);
    }
    console.log(`- Recursos (portadas): ${coverUpdates} migradas.`);
  }

  const assets = await selectAll(
    "resource_assets",
    "id, kind, filename, content_type, storage_path, bytes",
  );
  if (assets === null) {
    console.log("- Recursos (archivos): tabla inexistente, se omite.");
    return;
  }
  const urlById = new Map();
  let moved = 0;
  for (const row of assets) {
    const storedPath = String(row.storage_path ?? "").trim();
    if (isHttpUrl(storedPath)) {
      urlById.set(Number(row.id), storedPath);
      continue;
    }
    let bytes = null;
    const raw = row.bytes ? decodeBytea(row.bytes) : null;
    const markerPrefix = "\u0000GRAYSTORAGE:";
    const asText = raw ? raw.subarray(0, 64).toString("utf8") : "";
    let privatePath = storedPath;
    if (!privatePath && asText.startsWith(markerPrefix) && raw) {
      privatePath = raw.toString("utf8").slice(markerPrefix.length);
    }
    if (privatePath && !isHttpUrl(privatePath)) {
      const { data: blob, error } = await supabase.storage
        .from("recursos")
        .download(privatePath);
      if (!error && blob) {
        bytes = Buffer.from(await blob.arrayBuffer());
      }
    } else if (raw) {
      bytes = raw;
    }
    if (!bytes || bytes.byteLength === 0) continue;
    const contentType = String(row.content_type ?? "application/octet-stream");
    const kind = row.kind === "image" ? "imagenes" : "archivos";
    const uploaded = await uploadBytes(bytes, {
      folder: `recursos/${kind}`,
      contentType,
      filename: row.kind === "image" ? undefined : String(row.filename ?? "archivo"),
    });
    urlById.set(Number(row.id), uploaded.url);
    if (!DRY_RUN) {
      const { error } = await supabase
        .from("resource_assets")
        .update({ bytes: null, storage_path: uploaded.url })
        .eq("id", row.id);
      if (error) throw new Error(`resource_assets (${row.id}): ${error.message}`);
    }
    moved += 1;
    console.log(`  Archivo ${row.id} (${row.filename}) → ${uploaded.url}`);
  }
  console.log(`- Recursos (archivos): ${moved} migrados.`);

  // Reescribe imágenes del cuerpo que apuntaban a /api/resource-asset/<id>.
  if (resources && urlById.size > 0) {
    let rewritten = 0;
    for (const row of resources) {
      const body = String(row.body ?? "");
      if (!body.includes("/api/resource-asset/")) continue;
      const nextBody = body.replace(
        /\/api\/resource-asset\/(\d+)/g,
        (match, idText) => urlById.get(Number(idText)) ?? match,
      );
      if (nextBody === body) continue;
      if (!DRY_RUN) {
        const { error } = await supabase
          .from("resources")
          .update({ body: nextBody })
          .eq("id", row.id);
        if (error) throw new Error(`resources body (${row.id}): ${error.message}`);
      }
      rewritten += 1;
      console.log(`  Recurso ${row.id}: imágenes del cuerpo actualizadas.`);
    }
    console.log(`- Recursos (cuerpo): ${rewritten} reescritos.`);
  }
}

async function main() {
  console.log(
    `Migrando medios a Cloudinary (${PUBLIC_BASE})${DRY_RUN ? " [DRY RUN]" : ""}…`,
  );

  // Comprobar que la migración SQL de media_url ya se ejecutó.
  const check = await supabase.from("home_hero").select("media_url").limit(1);
  if (check.error && /media_url|schema cache|column/i.test(check.error.message)) {
    console.error(
      "Falta la columna media_url. Ejecuta primero supabase/media_storage.sql en el SQL Editor de Supabase.",
    );
    process.exit(1);
  }

  await migrateHomeHero();
  await migrateMediaUrlTable({
    table: "site_media",
    keyColumn: "key",
    typeColumn: "content_type",
    binaryColumn: "image",
    urlColumn: "media_url",
    folder: "sitio",
    label: "Configuraciones",
  });
  await migrateMediaUrlTable({
    table: "hero_panels",
    keyColumn: "slot",
    typeColumn: "content_type",
    binaryColumn: "image",
    urlColumn: "media_url",
    folder: "hero-paneles",
    label: "Paneles del hero",
  });
  await migrateMediaUrlTable({
    table: "hero_banners",
    keyColumn: "slot",
    typeColumn: "content_type",
    binaryColumn: "image",
    urlColumn: "media_url",
    folder: "hero-banners",
    label: "Banners del hero",
  });
  await migrateSimpleTable({
    table: "news_banners",
    textColumn: "id",
    binaryColumn: "image",
    typeColumn: "content_type",
    urlColumn: "image_url",
    folder: "novedades",
    label: "Novedades",
  });
  await migrateSimpleTable({
    table: "promotions",
    textColumn: "id",
    binaryColumn: "image",
    typeColumn: "content_type",
    urlColumn: "image_url",
    folder: "promociones",
    label: "Promociones",
  });
  await migrateBooks();
  await migrateVideos();
  await migrateResources();

  console.log("Listo.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
