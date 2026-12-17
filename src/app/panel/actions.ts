"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import {
  homeHeroExtension,
  isHomeHeroMediaSlot,
  isHomeHeroVideoSlot,
} from "@/content/home-hero";
import {
  deleteHomeHeroMedia,
  saveHomeHeroBannerHref,
  saveHomeHeroMedia,
  saveHomeHeroYoutube,
} from "@/lib/home-hero-store";
import {
  deleteNewsBanner as deleteNewsBannerRecord,
  moveNewsBanner as moveNewsBannerRecord,
  newsBannerExtension,
  newsBannerHrefMax,
  newsBannerImageUrlMax,
  newsBannerSubtitleMax,
  newsBannerTitleMax,
  normalizeNewsHref,
  normalizeNewsImageUrl,
  readNewsBannerUrl,
  saveNewsBanner as saveNewsBannerRecord,
} from "@/lib/news-banners";
import {
  deleteExclusiveVideo as deleteExclusiveVideoRecord,
  exclusiveVideoExtension,
  exclusiveVideoPosterExtension,
  exclusiveVideoUrlMax,
  moveExclusiveVideo as moveExclusiveVideoRecord,
  normalizeMediaUrl,
  readExclusiveVideoFileUrl,
  readExclusiveVideoPosterUrl,
  saveExclusiveVideo as saveExclusiveVideoRecord,
} from "@/lib/exclusive-videos";
import {
  promotionDescriptionMax,
  promotionExtension as promotionImageExtension,
  promotionImageUrl,
  promotionTitleMax,
} from "@/content/promotion";
import {
  deletePromotion as deletePromotionRecord,
  deletePromotionImage as deletePromotionImageRecord,
  readPromotion,
  readPromotionImageUrl,
  savePromotion as savePromotionRecord,
} from "@/lib/promotion";
import {
  bookCoverUrl,
  bookDetailMax,
  bookImageExtension,
  bookMediaUrlMax,
  bookSeoDescriptionMax,
  bookSeoTitleMax,
  bookSlugMax,
  bookTitleMax,
  bookTopicMax,
  bookUrlMax,
  bookVideoExtension,
  deleteBook as deleteBookRecord,
  normalizeBookSlug,
  parseWhopPlanId,
  moveBook as moveBookRecord,
  parseBookTopics,
  readBookBySlug,
  saveBook as saveBookRecord,
  type BookMediaItem,
  type BookMediaSaveInput,
  type BookMediaType,
} from "@/lib/books";
import { detectFaviconContentType } from "@/lib/favicon";
import { isSocialIconId } from "@/content/social-icons";
import { parseYoutubeVideoId } from "@/lib/youtube";
import {
  deleteResource as deleteResourceRecord,
  readResourceBySlug,
  saveResource as saveResourceRecord,
  saveResourceAsset,
} from "@/lib/resources";
import {
  normalizeResourceSlug,
  normalizeResourceUrl,
  parseResourceAttachments,
  resourceBodyMax,
  resourceCoverUrlMax,
  resourceExcerptMax,
  resourceImageExtension,
  resourceImageMaxBytes,
  resourceFileMaxBytes,
  resourceSeoDescriptionMax,
  resourceSeoTitleMax,
  resourceSlugMax,
  resourceTitleMax,
  type ResourceAttachment,
} from "@/content/resources";
import { isPanelAdmin } from "@/lib/panel-admin-session";
import {
  homeSectionIds,
  homeSectionNames,
  normalizeSectionAnchor,
  normalizeSiteSettings,
  siteHeroTaglineMax,
  siteMediaKeys,
  siteMenuItemIds,
  siteSeoDescriptionMax,
  siteSeoTitleMax,
  siteSettingsDefaults,
  type HomeSectionAnchors,
  type SiteMediaKey,
  type SiteMenuSettings,
  type SiteSeoSettings,
  type SiteSocialCustomLink,
} from "@/content/site-settings";
import {
  deleteSiteMedia as deleteSiteMediaRecord,
  readSiteSettings as readSiteSettingsRecord,
  saveSiteMedia as saveSiteMediaRecord,
  saveSiteSettings as saveSiteSettingsRecord,
  siteMediaExtension,
} from "@/lib/site-settings";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_VIDEO_BYTES = 10 * 1024 * 1024;
const MAX_FAVICON_BYTES = 2 * 1024 * 1024;

export type PanelResult = { ok: true } | { ok: false; message: string };

/**
 * Invalida el contenido cacheado de la home. Se usa en todas las actions que
 * guardan contenido para que el panel y la home queden al día al instante.
 */
function revalidateHome() {
  revalidatePath("/");
  revalidatePath("/panel");
  revalidatePath("/libros", "layout");
  revalidateTag("home-data", "max");
  revalidateTag("books", "max");
}

function storageMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/SUPABASE_SECRET_KEY/i.test(message)) {
    return "Falta SUPABASE_SECRET_KEY en el entorno del servidor.";
  }
  if (/home_hero|home_hero_config|schema cache|PGRST/i.test(message)) {
    return "Falta la tabla. Ejecuta supabase/home_hero.sql en el SQL Editor de Supabase.";
  }
  return "No se pudo guardar. Intenta de nuevo.";
}

export async function saveHeroMedia(formData: FormData): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const slot = String(formData.get("slot") ?? "");
  if (!isHomeHeroMediaSlot(slot)) {
    return { ok: false, message: "Casilla desconocida." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Elige un archivo antes de guardar." };
  }

  const video = isHomeHeroVideoSlot(slot);
  const maxBytes = video ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > maxBytes) {
    return {
      ok: false,
      message: video
        ? "El vídeo supera 10 MB. Recórtalo o comprímelo."
        : "La imagen supera 8 MB.",
    };
  }

  const extension = homeHeroExtension(file.type);
  const isVideoFile = extension === "mp4" || extension === "webm";
  if (!extension || isVideoFile !== video) {
    return {
      ok: false,
      message: video
        ? "Usa un vídeo MP4 o WebM."
        : "Usa JPG, PNG o WebP.",
    };
  }

  try {
    await saveHomeHeroMedia(
      slot,
      Buffer.from(await file.arrayBuffer()),
      extension,
    );
  } catch (error) {
    return { ok: false, message: storageMessage(error) };
  }

  revalidateHome();
  return { ok: true };
}

export async function removeHeroVideo(): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  try {
    await deleteHomeHeroMedia("video");
  } catch (error) {
    return { ok: false, message: storageMessage(error) };
  }

  revalidateHome();
  return { ok: true };
}

export async function saveHeroYoutube(formData: FormData): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const raw = String(formData.get("youtube") ?? "").trim();
  if (raw && !parseYoutubeVideoId(raw)) {
    return {
      ok: false,
      message: "Pega una URL de YouTube válida o el ID del vídeo.",
    };
  }

  try {
    await saveHomeHeroYoutube(raw);
  } catch (error) {
    return { ok: false, message: storageMessage(error) };
  }

  revalidateHome();
  return { ok: true };
}

/** Guarda el enlace del banner bajo Libros. */
export async function saveHeroBannerLink(
  formData: FormData,
): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const href = String(formData.get("href") ?? "").trim().slice(0, 1000);
  if (href && !normalizeNewsHref(href)) {
    return {
      ok: false,
      message: "El enlace debe empezar por https://, http://, / o #.",
    };
  }

  try {
    await saveHomeHeroBannerHref(href);
  } catch (error) {
    return { ok: false, message: storageMessage(error) };
  }

  revalidateHome();
  return { ok: true };
}

function newsStorageMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/SUPABASE_SECRET_KEY/i.test(message)) {
    return "Falta SUPABASE_SECRET_KEY en el entorno del servidor.";
  }
  if (/news_banners|schema cache|PGRST/i.test(message)) {
    return "Falta la tabla. Ejecuta supabase/news_banners.sql en el SQL Editor de Supabase.";
  }
  return message || "No se pudo guardar. Intenta de nuevo.";
}

export type NewsSaveResult =
  | {
      ok: true;
      id: number;
      slug?: string;
      previousSlug?: string;
      imageUrl?: string;
      hasImage?: boolean;
      posterUrl?: string;
      videoUrl?: string;
      media?: {
        gallery: BookMediaItem[];
        feature1: BookMediaItem | null;
        feature2: BookMediaItem | null;
        endImage?: BookMediaItem | null;
        topics?: BookMediaItem[][];
      };
    }
  | { ok: false; message: string };

export async function saveNewsBanner(
  formData: FormData,
): Promise<NewsSaveResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const rawId = String(formData.get("id") ?? "").trim();
  const id = rawId ? Number(rawId) : null;
  if (rawId && (!Number.isInteger(id) || Number(id) <= 0)) {
    return { ok: false, message: "Banner desconocido." };
  }

  const title = String(formData.get("title") ?? "").trim();
  const subtitle = String(formData.get("subtitle") ?? "").trim();
  const rawHref = String(formData.get("href") ?? "").trim();
  const rawImageUrl = String(formData.get("imageUrl") ?? "").trim();

  if (title.length > newsBannerTitleMax) {
    return {
      ok: false,
      message: `El título admite como máximo ${newsBannerTitleMax} caracteres.`,
    };
  }
  if (subtitle.length > newsBannerSubtitleMax) {
    return {
      ok: false,
      message: `El subtítulo admite como máximo ${newsBannerSubtitleMax} caracteres.`,
    };
  }
  if (rawHref.length > newsBannerHrefMax) {
    return { ok: false, message: "El enlace es demasiado largo." };
  }
  if (rawHref && !normalizeNewsHref(rawHref)) {
    return {
      ok: false,
      message: "El enlace debe empezar por https://, http://, / o #.",
    };
  }

  if (rawImageUrl.length > newsBannerImageUrlMax) {
    return { ok: false, message: "La URL de la imagen es demasiado larga." };
  }
  if (rawImageUrl && !normalizeNewsImageUrl(rawImageUrl)) {
    return {
      ok: false,
      message:
        "La URL de la imagen debe empezar por https://, http:// o / (ruta del proyecto).",
    };
  }

  const file = formData.get("file");
  let image: { bytes: Buffer; extension: string } | null = null;

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_IMAGE_BYTES) {
      return { ok: false, message: "La imagen supera 8 MB." };
    }
    const extension = newsBannerExtension(file.type);
    if (!extension) {
      return { ok: false, message: "Usa JPG, PNG o WebP." };
    }
    image = { bytes: Buffer.from(await file.arrayBuffer()), extension };
  }

  if (!id && !image && !rawImageUrl && !title) {
    return {
      ok: false,
      message: "Añade una imagen (archivo o URL) o escribe un título.",
    };
  }

  try {
    const savedId = await saveNewsBannerRecord({
      id,
      title,
      subtitle,
      href: rawHref,
      imageUrl: rawImageUrl,
      image,
    });
    revalidateHome();
    const savedImageUrl = (await readNewsBannerUrl(savedId)) ?? "";
    return { ok: true, id: savedId, imageUrl: savedImageUrl };
  } catch (error) {
    return { ok: false, message: newsStorageMessage(error) };
  }
}

export async function deleteNewsBanner(id: number): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "Banner desconocido." };
  }

  try {
    await deleteNewsBannerRecord(id);
  } catch (error) {
    return { ok: false, message: newsStorageMessage(error) };
  }

  revalidateHome();
  return { ok: true };
}

export async function moveNewsBanner(
  id: number,
  direction: "up" | "down",
): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "Banner desconocido." };
  }

  try {
    await moveNewsBannerRecord(id, direction === "up" ? "up" : "down");
  } catch (error) {
    return { ok: false, message: newsStorageMessage(error) };
  }

  revalidateHome();
  return { ok: true };
}

function videoStorageMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/SUPABASE_SECRET_KEY/i.test(message)) {
    return "Falta SUPABASE_SECRET_KEY en el entorno del servidor.";
  }
  if (/exclusive_videos|schema cache|PGRST/i.test(message)) {
    return "Falta la tabla. Ejecuta supabase/exclusive_videos.sql en el SQL Editor de Supabase.";
  }
  return message || "No se pudo guardar. Intenta de nuevo.";
}

export async function saveExclusiveVideo(
  formData: FormData,
): Promise<NewsSaveResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const rawId = String(formData.get("id") ?? "").trim();
  const id = rawId ? Number(rawId) : null;
  if (rawId && (!Number.isInteger(id) || Number(id) <= 0)) {
    return { ok: false, message: "Vídeo desconocido." };
  }

  const rawPosterUrl = String(formData.get("posterUrl") ?? "").trim();
  const rawVideoUrl = String(formData.get("videoUrl") ?? "").trim();

  if (rawPosterUrl.length > exclusiveVideoUrlMax) {
    return { ok: false, message: "La URL del póster es demasiado larga." };
  }
  if (rawVideoUrl.length > exclusiveVideoUrlMax) {
    return { ok: false, message: "La URL del vídeo es demasiado larga." };
  }
  if (rawPosterUrl && !normalizeMediaUrl(rawPosterUrl)) {
    return {
      ok: false,
      message: "La URL del póster debe empezar por https://, http:// o /.",
    };
  }
  if (rawVideoUrl && !normalizeMediaUrl(rawVideoUrl)) {
    return {
      ok: false,
      message: "La URL del vídeo debe empezar por https://, http:// o /.",
    };
  }

  const posterFile = formData.get("posterFile");
  const videoFile = formData.get("videoFile");

  let poster: { bytes: Buffer; extension: string } | null = null;
  let video: { bytes: Buffer; extension: string } | null = null;

  if (posterFile instanceof File && posterFile.size > 0) {
    if (posterFile.size > MAX_IMAGE_BYTES) {
      return { ok: false, message: "El póster supera 8 MB." };
    }
    const extension = exclusiveVideoPosterExtension(posterFile.type);
    if (!extension) {
      return { ok: false, message: "El póster debe ser JPG, PNG o WebP." };
    }
    poster = {
      bytes: Buffer.from(await posterFile.arrayBuffer()),
      extension,
    };
  }

  if (videoFile instanceof File && videoFile.size > 0) {
    if (videoFile.size > MAX_VIDEO_BYTES) {
      return {
        ok: false,
        message: "El vídeo supera 10 MB. Súbelo a YouTube y pega la URL.",
      };
    }
    const extension = exclusiveVideoExtension(videoFile.type);
    if (!extension) {
      return { ok: false, message: "El vídeo debe ser MP4 o WebM." };
    }
    video = {
      bytes: Buffer.from(await videoFile.arrayBuffer()),
      extension,
    };
  }

  if (!id && !poster && !rawPosterUrl) {
    return {
      ok: false,
      message: "Añade un póster (archivo o URL) para crear el vídeo.",
    };
  }

  try {
    const savedId = await saveExclusiveVideoRecord({
      id,
      posterUrl: rawPosterUrl,
      poster,
      videoUrl: rawVideoUrl,
      video,
    });
    revalidateHome();
    return {
      ok: true,
      id: savedId,
      posterUrl: (await readExclusiveVideoPosterUrl(savedId)) ?? "",
      videoUrl: (await readExclusiveVideoFileUrl(savedId)) ?? "",
    };
  } catch (error) {
    return { ok: false, message: videoStorageMessage(error) };
  }
}

export async function deleteExclusiveVideo(id: number): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "Vídeo desconocido." };
  }

  try {
    await deleteExclusiveVideoRecord(id);
  } catch (error) {
    return { ok: false, message: videoStorageMessage(error) };
  }

  revalidateHome();
  return { ok: true };
}

export async function moveExclusiveVideo(
  id: number,
  direction: "up" | "down",
): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "Vídeo desconocido." };
  }

  try {
    await moveExclusiveVideoRecord(id, direction === "up" ? "up" : "down");
  } catch (error) {
    return { ok: false, message: videoStorageMessage(error) };
  }

  revalidateHome();
  return { ok: true };
}

function bookStorageMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/SUPABASE_SECRET_KEY/i.test(message)) {
    return "Falta SUPABASE_SECRET_KEY en el entorno del servidor.";
  }
  if (/duplicate|unique/i.test(message)) {
    return "Ese enlace (slug) ya está en uso.";
  }
  if (/landside_books|schema cache|PGRST/i.test(message)) {
    return "Falta la tabla. Ejecuta supabase/landside_books.sql en el SQL Editor de Supabase.";
  }
  return message || "No se pudo guardar. Intenta de nuevo.";
}

export async function saveBook(formData: FormData): Promise<NewsSaveResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const rawId = String(formData.get("id") ?? "").trim();
  const id = rawId ? Number(rawId) : null;
  if (rawId && (!Number.isInteger(id) || Number(id) <= 0)) {
    return { ok: false, message: "Libro desconocido." };
  }

  const title = String(formData.get("title") ?? "").trim();
  const rawSlug = String(formData.get("slug") ?? "").trim();
  const slug = normalizeBookSlug(rawSlug);
  const detail = String(formData.get("detail") ?? "").trim();
  const detailTitle = String(formData.get("detailTitle") ?? "").trim();
  const detailSubtitle = String(formData.get("detailSubtitle") ?? "").trim();
  const seoTitle = String(formData.get("seoTitle") ?? "").trim();
  const seoDescription = String(formData.get("seoDescription") ?? "").trim();
  const rawImageUrl = String(formData.get("imageUrl") ?? "").trim();
  const endEyebrow = String(formData.get("endEyebrow") ?? "").trim();
  const endTitle = String(formData.get("endTitle") ?? "").trim();
  const endDescription = String(formData.get("endDescription") ?? "").trim();
  const endPriceArs = String(formData.get("endPriceArs") ?? "").trim();
  const endPriceUsd = String(formData.get("endPriceUsd") ?? "").trim();
  const endBuyUrlArs = String(formData.get("endBuyUrlArs") ?? "").trim();
  const endBuyUrlUsd = String(formData.get("endBuyUrlUsd") ?? "").trim();
  const rawWhopPlanIdArs = String(
    formData.get("endWhopPlanIdArs") ?? "",
  ).trim();
  const rawWhopPlanIdUsd = String(
    formData.get("endWhopPlanIdUsd") ?? "",
  ).trim();
  const endWhopPlanIdArs = parseWhopPlanId(rawWhopPlanIdArs);
  const endWhopPlanIdUsd = parseWhopPlanId(rawWhopPlanIdUsd);

  if (title.length > bookTitleMax) {
    return {
      ok: false,
      message: `El título admite como máximo ${bookTitleMax} caracteres.`,
    };
  }
  if (rawSlug && !slug) {
    return {
      ok: false,
      message: "El enlace (slug) solo admite letras, números y guiones.",
    };
  }
  if (rawSlug.length > bookSlugMax + 40) {
    return { ok: false, message: "El enlace (slug) es demasiado largo." };
  }
  if (detail.length > bookDetailMax) {
    return {
      ok: false,
      message: `La descripción admite como máximo ${bookDetailMax} caracteres.`,
    };
  }
  if (detailTitle.length > 90) {
    return { ok: false, message: "El título del detalle es demasiado largo." };
  }
  if (detailSubtitle.length > 400) {
    return { ok: false, message: "El subtítulo del detalle es demasiado largo." };
  }
  if (seoTitle.length > bookSeoTitleMax) {
    return {
      ok: false,
      message: `El título SEO admite como máximo ${bookSeoTitleMax} caracteres.`,
    };
  }
  if (seoDescription.length > bookSeoDescriptionMax) {
    return {
      ok: false,
      message: `La descripción SEO admite como máximo ${bookSeoDescriptionMax} caracteres.`,
    };
  }
  if (endEyebrow.length > 90 || endTitle.length > 90) {
    return { ok: false, message: "El rótulo o el título del slide 3 es demasiado largo." };
  }
  if (endDescription.length > 800) {
    return { ok: false, message: "La descripción del slide 3 es demasiado larga." };
  }
  if (endPriceArs.length > 40 || endPriceUsd.length > 40) {
    return { ok: false, message: "El precio del slide 3 es demasiado largo." };
  }
  if (endWhopPlanIdArs === null || endWhopPlanIdUsd === null) {
    return {
      ok: false,
      message:
        "Los Plan ID de Whop deben contener plan_… Pegá el link de checkout o el ID.",
    };
  }
  if (
    endBuyUrlArs.length > bookUrlMax ||
    endBuyUrlUsd.length > bookUrlMax
  ) {
    return { ok: false, message: "El link de venta es demasiado largo." };
  }
  if (endBuyUrlArs && !bookCoverUrl(endBuyUrlArs)) {
    return {
      ok: false,
      message:
        "El link de venta ARS debe empezar por https://, http:// o /.",
    };
  }
  if (endBuyUrlUsd && !bookCoverUrl(endBuyUrlUsd)) {
    return {
      ok: false,
      message:
        "El link de venta USD debe empezar por https://, http:// o /.",
    };
  }

  let rawEndTopics: unknown = [];
  try {
    rawEndTopics = JSON.parse(String(formData.get("endTopics") ?? "[]"));
  } catch {
    rawEndTopics = [];
  }
  const endTopics = (Array.isArray(rawEndTopics) ? rawEndTopics : [])
    .map((topic) => String(topic).replace(/\s+/g, " ").trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, 40);
  if (rawImageUrl.length > bookUrlMax) {
    return { ok: false, message: "La URL de la portada es demasiado larga." };
  }
  if (rawImageUrl && !bookCoverUrl(rawImageUrl)) {
    return {
      ok: false,
      message: "La URL de la portada debe empezar por https://, http:// o /.",
    };
  }

  let rawTopics: unknown = [];
  try {
    rawTopics = JSON.parse(String(formData.get("topics") ?? "[]"));
  } catch {
    rawTopics = [];
  }
  if (Array.isArray(rawTopics) && rawTopics.length > bookTopicMax) {
    return {
      ok: false,
      message: `Máximo ${bookTopicMax} temas por libro.`,
    };
  }
  const topics = parseBookTopics(rawTopics);

  const file = formData.get("file");
  let image: { bytes: Buffer; extension: string } | null = null;

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_IMAGE_BYTES) {
      return { ok: false, message: "La portada supera 8 MB." };
    }
    const extension = bookImageExtension(file.type);
    if (!extension) {
      return { ok: false, message: "La portada debe ser JPG, PNG o WebP." };
    }
    image = { bytes: Buffer.from(await file.arrayBuffer()), extension };
  }

  if (!id && !image && !rawImageUrl) {
    return {
      ok: false,
      message: "Añade una portada (archivo o URL) para crear el libro.",
    };
  }

  /* Multimedia del slide 1. El panel manda un JSON con el orden y, aparte,
     los archivos elegidos en `mediaFile:<key>`. */
  type RawMedia = {
    key?: string;
    id?: number | null;
    type?: string;
    url?: string;
  };
  type RawMediaForm = {
    gallery?: RawMedia[];
    feature1?: RawMedia | null;
    feature2?: RawMedia | null;
    endImage?: RawMedia | null;
    topics?: { index?: number; items?: RawMedia[] }[];
  };

  let rawMedia: RawMediaForm = {};
  try {
    rawMedia = JSON.parse(String(formData.get("media") ?? "{}")) as RawMediaForm;
  } catch {
    rawMedia = {};
  }

  let mediaError: string | null = null;

  async function readMedia(
    raw: RawMedia | null | undefined,
  ): Promise<BookMediaSaveInput | null> {
    if (!raw) return null;
    const type: BookMediaType = raw.type === "video" ? "video" : "image";
    const url = String(raw.url ?? "").trim();
    if (url.length > bookMediaUrlMax) {
      mediaError = "Una de las URLs de multimedia es demasiado larga.";
      return null;
    }
    if (url && !bookCoverUrl(url)) {
      mediaError =
        "Las URLs de multimedia deben empezar por https://, http:// o /.";
      return null;
    }

    const mediaId =
      typeof raw.id === "number" && Number.isInteger(raw.id) && raw.id > 0
        ? raw.id
        : null;

    const mediaFile = raw.key ? formData.get(`mediaFile:${raw.key}`) : null;
    let media: { bytes: Buffer; extension: string } | null = null;

    if (mediaFile instanceof File && mediaFile.size > 0) {
      if (type === "image") {
        if (mediaFile.size > MAX_IMAGE_BYTES) {
          mediaError = "Cada imagen del detalle debe pesar menos de 8 MB.";
          return null;
        }
        const extension = bookImageExtension(mediaFile.type);
        if (!extension) {
          mediaError = "Las imágenes deben ser JPG, PNG o WebP.";
          return null;
        }
        media = { bytes: Buffer.from(await mediaFile.arrayBuffer()), extension };
      } else {
        if (mediaFile.size > MAX_VIDEO_BYTES) {
          mediaError = "Cada vídeo del detalle debe pesar menos de 10 MB.";
          return null;
        }
        const extension = bookVideoExtension(mediaFile.type);
        if (!extension) {
          mediaError = "Los vídeos deben ser MP4 o WebM.";
          return null;
        }
        media = { bytes: Buffer.from(await mediaFile.arrayBuffer()), extension };
      }
    }

    if (!mediaId && !media && !url) return null;
    return { id: mediaId, type, url, file: media };
  }

  const galleryRaw = Array.isArray(rawMedia.gallery)
    ? rawMedia.gallery.slice(0, 8)
    : [];
  const gallery: BookMediaSaveInput[] = [];
  for (const item of galleryRaw) {
    const parsed = await readMedia(item);
    if (parsed) gallery.push(parsed);
  }
  const feature1 = await readMedia(rawMedia.feature1);
  const feature2 = await readMedia(rawMedia.feature2);
  const endImage = await readMedia(rawMedia.endImage);

  const topicImages: BookMediaSaveInput[][] = topics.map(() => []);
  if (Array.isArray(rawMedia.topics)) {
    for (const group of rawMedia.topics) {
      const index = Number(group.index);
      if (!Number.isInteger(index) || index < 0 || index >= topics.length) {
        continue;
      }
      const items = Array.isArray(group.items) ? group.items : [];
      for (const raw of items) {
        const parsed = await readMedia(raw);
        if (parsed) topicImages[index]?.push(parsed);
      }
    }
  }

  if (mediaError) {
    return { ok: false, message: mediaError };
  }

  try {
    const saved = await saveBookRecord({
      id,
      slug,
      title,
      detail,
      detailTitle,
      detailSubtitle,
      seoTitle,
      seoDescription,
      imageUrl: rawImageUrl,
      topics,
      gallery,
      feature1,
      feature2,
      topicImages,
      endEyebrow,
      endTitle,
      endDescription,
      endTopics,
      endPriceArs,
      endPriceUsd,
      endBuyUrlArs,
      endBuyUrlUsd,
      endWhopPlanIdArs: endWhopPlanIdArs ?? "",
      endWhopPlanIdUsd: endWhopPlanIdUsd ?? "",
      endImage,
      image,
    });
    /* Invalida los datos cacheados sin revalidar /panel: hacerlo reemplazaba
       el formulario mientras React desmontaba los inputs de imagen. */
    revalidateTag("books", "max");
    revalidateTag("home-data", "max");
    revalidatePath("/libros", "layout");
    revalidatePath("/libros");
    revalidatePath(`/libros/${saved.slug}`);
    if (saved.previousSlug && saved.previousSlug !== saved.slug) {
      revalidatePath(`/libros/${saved.previousSlug}`);
    }
    const savedBook = await readBookBySlug(saved.slug);
    return {
      ok: true,
      id: saved.id,
      slug: saved.slug,
      previousSlug: saved.previousSlug,
      imageUrl: savedBook?.imageUrl ?? "",
      hasImage: savedBook?.hasImage ?? Boolean(image),
      media: savedBook
        ? {
            gallery: savedBook.gallery,
            feature1: savedBook.feature1,
            feature2: savedBook.feature2,
            endImage: savedBook.end.image,
            topics: savedBook.topics.map((topic) => topic.images),
          }
        : undefined,
    };
  } catch (error) {
    return { ok: false, message: bookStorageMessage(error) };
  }
}

export async function deleteBook(id: number): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "Libro desconocido." };
  }

  try {
    await deleteBookRecord(id);
  } catch (error) {
    return { ok: false, message: bookStorageMessage(error) };
  }

  revalidateHome();
  return { ok: true };
}

export async function moveBook(
  id: number,
  direction: "up" | "down",
): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "Libro desconocido." };
  }

  try {
    await moveBookRecord(id, direction === "up" ? "up" : "down");
  } catch (error) {
    return { ok: false, message: bookStorageMessage(error) };
  }

  revalidateHome();
  return { ok: true };
}

function promotionStorageMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/SUPABASE_SECRET_KEY/i.test(message)) {
    return "Falta SUPABASE_SECRET_KEY en el entorno del servidor.";
  }
  if (/promotions|schema cache|PGRST/i.test(message)) {
    return "Falta la tabla. Ejecuta supabase/promotions.sql en el SQL Editor de Supabase.";
  }
  return message || "No se pudo guardar. Intenta de nuevo.";
}

export type PromotionSaveResult =
  | { ok: true; id: number; imageUrl?: string; hasImage?: boolean }
  | { ok: false; message: string };

export async function savePromotion(
  formData: FormData,
): Promise<PromotionSaveResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const rawId = String(formData.get("id") ?? "").trim();
  const id = rawId ? Number(rawId) : null;
  if (rawId && (!Number.isInteger(id) || Number(id) <= 0)) {
    return { ok: false, message: "Promoción desconocida." };
  }

  const enabled = formData.get("enabled") === "on";
  const confetti = formData.get("confetti") === "on";
  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const rawImageUrl = String(formData.get("imageUrl") ?? "").trim();

  if (title.length > promotionTitleMax) {
    return { ok: false, message: "El título de la promoción es demasiado largo." };
  }
  if (description.length > promotionDescriptionMax) {
    return { ok: false, message: "La descripción de la promoción es demasiado larga." };
  }
  if (rawImageUrl.length > 1000) {
    return { ok: false, message: "La URL de la imagen es demasiado larga." };
  }
  if (rawImageUrl && !promotionImageUrl(rawImageUrl)) {
    return {
      ok: false,
      message: "La URL de la imagen debe empezar por https://, http:// o /.",
    };
  }

  const file = formData.get("file");
  let image: { bytes: Buffer; extension: string } | null = null;

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_IMAGE_BYTES) {
      return { ok: false, message: "La imagen supera 8 MB." };
    }
    const extension = promotionImageExtension(file.type);
    if (!extension) {
      return { ok: false, message: "Usa JPG, PNG o WebP." };
    }
    image = { bytes: Buffer.from(await file.arrayBuffer()), extension };
  }

  if (enabled && !image && !rawImageUrl) {
    /* Puede haber una imagen ya guardada en la base: en ese caso no hace falta
       volver a subirla para editar el título o la descripción. */
    let hasStoredImage = false;
    if (id) {
      try {
        hasStoredImage = Boolean((await readPromotion(id))?.hasImage);
      } catch {
        hasStoredImage = false;
      }
    }
    if (!hasStoredImage) {
      return { ok: false, message: "Añade una imagen para activar la promoción." };
    }
  }

  try {
    const savedId = await savePromotionRecord({
      id,
      enabled,
      confetti,
      title,
      description,
      imageUrl: rawImageUrl,
      image,
    });
    revalidateHome();
    const saved = await readPromotion(savedId);
    return {
      ok: true,
      id: savedId,
      imageUrl: (await readPromotionImageUrl(savedId)) ?? saved?.imageUrl ?? "",
      hasImage: saved?.hasImage ?? false,
    };
  } catch (error) {
    return { ok: false, message: promotionStorageMessage(error) };
  }
}

export async function removePromotionImage(id: number): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "Promoción desconocida." };
  }

  try {
    await deletePromotionImageRecord(id);
  } catch (error) {
    return { ok: false, message: promotionStorageMessage(error) };
  }

  revalidateHome();
  return { ok: true };
}

export async function deletePromotion(id: number): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "Promoción desconocida." };
  }

  try {
    await deletePromotionRecord(id);
  } catch (error) {
    return { ok: false, message: promotionStorageMessage(error) };
  }

  revalidateHome();
  return { ok: true };
}

function resourcesStorageMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/SUPABASE_SECRET_KEY/i.test(message)) {
    return "Falta SUPABASE_SECRET_KEY en el entorno del servidor.";
  }
  if (/resources|resource_assets|schema cache|PGRST/i.test(message)) {
    return "Falta la tabla. Ejecuta supabase/resources.sql en el SQL Editor de Supabase.";
  }
  return message || "No se pudo guardar. Intenta de nuevo.";
}

export type ResourceSaveResult =
  | {
      ok: true;
      id: number;
      slug: string;
      coverUrl?: string;
      hasCover?: boolean;
    }
  | { ok: false; message: string };

export type ResourceAssetResult =
  | {
      ok: true;
      asset: ResourceAttachment & { kind: "image" | "file"; url: string };
    }
  | { ok: false; message: string };

function revalidateResources(slug?: string) {
  revalidatePath("/recursos");
  if (slug) revalidatePath(`/recursos/${slug}`);
  revalidatePath("/panel");
}

export async function saveResource(
  formData: FormData,
): Promise<ResourceSaveResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const rawId = String(formData.get("id") ?? "").trim();
  const id = rawId ? Number(rawId) : null;
  if (rawId && (!Number.isInteger(id) || Number(id) <= 0)) {
    return { ok: false, message: "Recurso desconocido." };
  }

  const title = String(formData.get("title") ?? "").trim();
  const slug = normalizeResourceSlug(formData.get("slug"));
  const seoTitle = String(formData.get("seoTitle") ?? "").trim();
  const seoDescription = String(formData.get("seoDescription") ?? "").trim();
  const excerpt = String(formData.get("excerpt") ?? "").trim();
  const body = String(formData.get("body") ?? "");
  const coverUrl = String(formData.get("coverUrl") ?? "").trim();
  const published = String(formData.get("published") ?? "") !== "0";
  const keepCover = String(formData.get("keepCover") ?? "") === "1";

  if (title.length < 2) {
    return { ok: false, message: "Escribe un título." };
  }
  if (title.length > resourceTitleMax) {
    return {
      ok: false,
      message: `El título admite como máximo ${resourceTitleMax} caracteres.`,
    };
  }
  if (slug.length > resourceSlugMax) {
    return { ok: false, message: "El enlace es demasiado largo." };
  }
  if (seoTitle.length > resourceSeoTitleMax) {
    return {
      ok: false,
      message: `El título SEO admite como máximo ${resourceSeoTitleMax} caracteres.`,
    };
  }
  if (seoDescription.length > resourceSeoDescriptionMax) {
    return {
      ok: false,
      message: `La descripción SEO admite como máximo ${resourceSeoDescriptionMax} caracteres.`,
    };
  }
  if (excerpt.length > resourceExcerptMax) {
    return {
      ok: false,
      message: `El resumen admite como máximo ${resourceExcerptMax} caracteres.`,
    };
  }
  if (body.length > resourceBodyMax) {
    return { ok: false, message: "El texto del recurso es demasiado largo." };
  }
  if (coverUrl.length > resourceCoverUrlMax) {
    return { ok: false, message: "La URL de portada es demasiado larga." };
  }
  if (coverUrl && !normalizeResourceUrl(coverUrl)) {
    return {
      ok: false,
      message: "La portada debe ser una URL https:// o una ruta que empiece por /.",
    };
  }

  let attachments: ResourceAttachment[] = [];
  try {
    attachments = parseResourceAttachments(
      JSON.parse(String(formData.get("attachments") ?? "[]")),
    );
  } catch {
    attachments = [];
  }

  const file = formData.get("cover");
  let cover: { bytes: Buffer; extension: string } | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > resourceImageMaxBytes) {
      return { ok: false, message: "La portada supera 8 MB." };
    }
    const extension = resourceImageExtension(file.type);
    if (!extension) {
      return { ok: false, message: "Usa JPG, PNG o WebP para la portada." };
    }
    cover = { bytes: Buffer.from(await file.arrayBuffer()), extension };
  }

  try {
    const saved = await saveResourceRecord({
      id,
      title,
      slug,
      seoTitle,
      seoDescription,
      excerpt,
      body,
      coverUrl,
      keepCover,
      published,
      attachments,
      cover,
    });
    revalidateResources(saved.slug);
    const stored = await readResourceBySlug(saved.slug, true);
    return {
      ok: true,
      id: saved.id,
      slug: saved.slug,
      coverUrl: stored?.coverUrl ?? "",
      hasCover: stored?.hasCover ?? Boolean(cover),
    };
  } catch (error) {
    return { ok: false, message: resourcesStorageMessage(error) };
  }
}

export async function deleteResource(id: number): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }
  if (!Number.isInteger(id) || id <= 0) {
    return { ok: false, message: "Recurso desconocido." };
  }

  try {
    await deleteResourceRecord(id);
  } catch (error) {
    return { ok: false, message: resourcesStorageMessage(error) };
  }

  revalidateResources();
  return { ok: true };
}

/** Sube una imagen del cuerpo o un adjunto (PDF, ZIP, cualquier archivo). */
export async function uploadResourceAsset(
  formData: FormData,
): Promise<ResourceAssetResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Elige un archivo." };
  }

  const imageExtension = resourceImageExtension(file.type);
  const isImage = Boolean(imageExtension);

  if (isImage) {
    if (file.size > resourceImageMaxBytes) {
      return { ok: false, message: "La imagen supera 8 MB." };
    }
  } else if (file.size > resourceFileMaxBytes) {
    return { ok: false, message: "El archivo supera 30 MB." };
  }

  const contentType = file.type || "application/octet-stream";
  const filename =
    file.name.trim().slice(0, 140) ||
    (isImage ? "imagen" : "archivo");

  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const savedAsset = await saveResourceAsset({
      bytes,
      contentType,
      filename,
      kind: isImage ? "image" : "file",
    });
    return {
      ok: true,
      asset: {
        assetId: savedAsset.id,
        url: savedAsset.url,
        filename,
        contentType,
        size: bytes.byteLength,
        kind: isImage ? "image" : "file",
      },
    };
  } catch (error) {
    return { ok: false, message: resourcesStorageMessage(error) };
  }
}

/* -------------------------------------------------------------------------- */
/* Configuraciones del sitio                                                  */
/* -------------------------------------------------------------------------- */

const SITE_MEDIA_KEYS = new Set<string>([
  ...Object.values(siteMediaKeys.logos),
  ...siteMediaKeys.menu,
  ...Object.values(siteMediaKeys.background),
  ...siteMediaKeys.about,
  ...siteMediaKeys.footer,
]);

function isSiteMediaKey(value: string): value is SiteMediaKey {
  return SITE_MEDIA_KEYS.has(value);
}

function settingsStorageMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  if (/SUPABASE_SECRET_KEY/i.test(message)) {
    return "Falta SUPABASE_SECRET_KEY en el entorno del servidor.";
  }
  if (/site_settings|site_media|schema cache|PGRST/i.test(message)) {
    return "Falta la tabla. Ejecuta supabase/site_settings.sql en el SQL Editor de Supabase.";
  }
  return message || "No se pudo guardar. Intenta de nuevo.";
}

export async function saveSiteSettings(formData: FormData): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const read = (name: string, max: number) =>
    String(formData.get(name) ?? "").trim().slice(0, max);

  const currentSettings = await readSiteSettingsRecord();

  const hasWhatsappField = formData.has("whatsappPhone");
  const rawWhatsappPhone = read("whatsappPhone", 40);
  const whatsappDigits = rawWhatsappPhone.replace(/\D/g, "");
  if (
    hasWhatsappField &&
    whatsappDigits &&
    (whatsappDigits.length < 8 || whatsappDigits.length > 15)
  ) {
    return {
      ok: false,
      message:
        "El número de WhatsApp debe tener entre 8 y 15 dígitos, con código de país.",
    };
  }

  const videosCtaHref = read("videosCtaHref", 1000);
  if (videosCtaHref && !normalizeNewsHref(videosCtaHref)) {
    return {
      ok: false,
      message:
        "El enlace del botón MÁS debe empezar por https://, http://, / o #.",
    };
  }

  const hasCustomSocial = formData.has("socialCustom");
  const socialCustom: SiteSocialCustomLink[] = [];
  if (hasCustomSocial) {
    let rawCustomSocial: unknown = [];
    try {
      rawCustomSocial = JSON.parse(
        String(formData.get("socialCustom") ?? "[]"),
      );
    } catch {
      rawCustomSocial = [];
    }
    const list = Array.isArray(rawCustomSocial) ? rawCustomSocial : [];
    if (list.length > 8) {
      return { ok: false, message: "Máximo 8 redes sociales extra." };
    }
    for (const value of list) {
      if (!value || typeof value !== "object") continue;
      const item = value as Record<string, unknown>;
      const label = String(item.label ?? "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 40);
      const href = String(item.href ?? "").trim().slice(0, 1000);
      if (!label && !href) continue;
      if (!label || !href) {
        return {
          ok: false,
          message: "Cada red social extra necesita nombre y enlace.",
        };
      }
      if (!normalizeNewsHref(href)) {
        return {
          ok: false,
          message: `El enlace de ${label} debe empezar por https://, http://, / o #.`,
        };
      }
      const icon = String(item.icon ?? "").trim();
      socialCustom.push({
        label,
        href,
        enabled: item.enabled !== false,
        icon: isSocialIconId(icon) ? icon : "",
      });
    }
  }

  const socialHref = (name: string) => read(name, 1000);
  const socialInstagramHref = socialHref("socialInstagramHref");
  const socialXHref = socialHref("socialXHref");
  const socialTiktokHref = socialHref("socialTiktokHref");

  for (const [network, href] of [
    ["Instagram", socialInstagramHref],
    ["X", socialXHref],
    ["TikTok", socialTiktokHref],
  ] as const) {
    if (href && !normalizeNewsHref(href)) {
      return {
        ok: false,
        message: `El link de ${network} debe empezar por https://, http:// o /.`,
      };
    }
  }

  const hasHeaderFields = formData.has("headerInstagramLabel");
  const header = (key: string) => ({
    label: read(`header${key}Label`, 60),
    labelEn: read(`header${key}LabelEn`, 60),
    href: read(`header${key}Href`, 1000),
    enabled: formData.get(`header${key}Enabled`) === "on",
  });
  const headerButtons = hasHeaderFields
    ? {
        instagram: header("Instagram"),
        tiktok: header("Tiktok"),
        books: header("Books"),
      }
    : currentSettings.headerButtons;

  if (hasHeaderFields) {
    for (const [name, item] of [
      ["Instagram", headerButtons.instagram],
      ["TikTok", headerButtons.tiktok],
      ["Libros", headerButtons.books],
    ] as const) {
      if (item.href && !normalizeNewsHref(item.href)) {
        return {
          ok: false,
          message: `El enlace del botón ${name} debe empezar por https://, http://, / o #.`,
        };
      }
    }
  }

  const readColor = (name: string) => {
    const value = read(name, 20);
    return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value) ? value : "";
  };
  const novedadesColorsAuto =
    formData.get("novedadesColorsAuto") === "on";
  const videosColorsAuto = formData.get("videosColorsAuto") === "on";
  const librosColorsAuto = formData.get("librosColorsAuto") === "on";
  const aboutColorsAuto = formData.get("aboutColorsAuto") === "on";
  const hasNovedadesColors =
    formData.has("novedadesColorsAuto") ||
    formData.has("novedadesTitleColor");
  const hasVideosColors =
    formData.has("videosColorsAuto") ||
    formData.has("videosTitleColor") ||
    formData.has("videosTextColor");
  const hasLibrosColors =
    formData.has("librosColorsAuto") ||
    formData.has("librosTitleColor") ||
    formData.has("librosTextColor");
  const hasAboutColors =
    formData.has("aboutColorsAuto") ||
    formData.has("aboutTitleColor") ||
    formData.has("aboutTextColor");

  const hasMenuFields = siteMenuItemIds.some((id) =>
    formData.has(`menu-${id}-label`),
  );
  const menu = hasMenuFields
    ? (Object.fromEntries(
        siteMenuItemIds.map((id) => [
          id,
          {
            label: read(`menu-${id}-label`, 60),
            labelEn: read(`menu-${id}-labelEn`, 60),
          },
        ]),
      ) as SiteMenuSettings)
    : currentSettings.menu;

  const hasAnchorFields = homeSectionIds.some((id) =>
    formData.has(`anchor-${id}`),
  );
  let sectionAnchors: HomeSectionAnchors = currentSettings.sectionAnchors;
  if (hasAnchorFields) {
    const nextAnchors = { ...currentSettings.sectionAnchors };
    for (const id of homeSectionIds) {
      const fallback = siteSettingsDefaults.sectionAnchors[id];
      const rawAnchor = read(`anchor-${id}`, 80).replace(/^#+/, "").trim();
      const normalized = normalizeSectionAnchor(rawAnchor);
      if (rawAnchor && !normalized) {
        return {
          ok: false,
          message: `El enlace de ${homeSectionNames[id]} solo admite letras, números y guiones.`,
        };
      }
      nextAnchors[id] = normalized || fallback;
    }
    const values = homeSectionIds.map((id) => nextAnchors[id]);
    if (new Set(values).size !== values.length) {
      return {
        ok: false,
        message: "Cada sección necesita un enlace (ancla) distinto.",
      };
    }
    sectionAnchors = nextAnchors;
  }

  const hasTaglineFields = formData.has("heroTagline");
  const hasSeoFields = formData.has("homeSeoTitle");
  const seo: SiteSeoSettings = hasSeoFields
    ? {
        homeTitle: read("homeSeoTitle", siteSeoTitleMax),
        homeDescription: read("homeSeoDescription", siteSeoDescriptionMax),
        booksTitle: read("booksSeoTitle", siteSeoTitleMax),
        booksDescription: read("booksSeoDescription", siteSeoDescriptionMax),
        resourcesTitle: read("resourcesSeoTitle", siteSeoTitleMax),
        resourcesDescription: read(
          "resourcesSeoDescription",
          siteSeoDescriptionMax,
        ),
      }
    : currentSettings.seo;

  const settings = normalizeSiteSettings({
    menuBarColor: read("menuBarColor", 80),
    whatsappPhone: hasWhatsappField
      ? whatsappDigits || currentSettings.whatsappPhone
      : currentSettings.whatsappPhone,
    heroTagline: hasTaglineFields
      ? read("heroTagline", siteHeroTaglineMax)
      : currentSettings.heroTagline,
    heroTaglineEn: hasTaglineFields
      ? read("heroTaglineEn", siteHeroTaglineMax)
      : currentSettings.heroTaglineEn,
    seo,
    sectionAnchors,
    menu,
    headerButtons,
    shop: currentSettings.shop,
    novedades: {
      title: read("novedadesTitle", 120),
      titleEn: read("novedadesTitleEn", 120),
      background: read("novedadesBackground", 120),
      titleColor: hasNovedadesColors
        ? novedadesColorsAuto
          ? ""
          : readColor("novedadesTitleColor")
        : currentSettings.novedades.titleColor,
    },
    videos: {
      title: read("videosTitle", 120),
      titleEn: read("videosTitleEn", 120),
      subtitle: read("videosSubtitle", 240),
      subtitleEn: read("videosSubtitleEn", 240),
      highlight: read("videosHighlight", 80),
      highlightEn: read("videosHighlightEn", 80),
      ctaLabel: read("videosCtaLabel", 80),
      ctaLabelEn: read("videosCtaLabelEn", 80),
      ctaHref: videosCtaHref,
      background: read("videosBackground", 120),
      titleColor: hasVideosColors
        ? videosColorsAuto
          ? ""
          : readColor("videosTitleColor")
        : currentSettings.videos.titleColor,
      textColor: hasVideosColors
        ? videosColorsAuto
          ? ""
          : readColor("videosTextColor")
        : currentSettings.videos.textColor,
    },
    libros: {
      title: read("librosTitle", 120),
      titleEn: read("librosTitleEn", 120),
      background: read("librosBackground", 120),
      titleColor: hasLibrosColors
        ? librosColorsAuto
          ? ""
          : readColor("librosTitleColor")
        : currentSettings.libros.titleColor,
      textColor: hasLibrosColors
        ? librosColorsAuto
          ? ""
          : readColor("librosTextColor")
        : currentSettings.libros.textColor,
    },
    bookNotes: currentSettings.bookNotes,
    about: {
      mode: formData.get("aboutMode") === "carousel" ? "carousel" : "video",
      eyebrow: read("aboutEyebrow", 120),
      eyebrowEn: read("aboutEyebrowEn", 120),
      title: read("aboutTitle", 120),
      titleEn: read("aboutTitleEn", 120),
      subtitle: read("aboutSubtitle", 400),
      subtitleEn: read("aboutSubtitleEn", 400),
      text: read("aboutText", 2000),
      textEn: read("aboutTextEn", 2000),
      ctaLabel: read("aboutCtaLabel", 80),
      ctaLabelEn: read("aboutCtaLabelEn", 80),
      ctaHref: read("aboutCtaHref", 1000),
      videoUrl: read("aboutVideoUrl", 1000),
      posterUrl: read("aboutPosterUrl", 1000),
      background: read("aboutBackground", 120),
      titleColor: hasAboutColors
        ? aboutColorsAuto
          ? ""
          : readColor("aboutTitleColor")
        : currentSettings.about.titleColor,
      textColor: hasAboutColors
        ? aboutColorsAuto
          ? ""
          : readColor("aboutTextColor")
        : currentSettings.about.textColor,
    },
    social: {
      instagram: {
        enabled: formData.get("socialInstagramEnabled") === "on",
        href: socialInstagramHref,
      },
      x: {
        enabled: formData.get("socialXEnabled") === "on",
        href: socialXHref,
      },
      tiktok: {
        enabled: formData.get("socialTiktokEnabled") === "on",
        href: socialTiktokHref,
      },
      custom: hasCustomSocial
        ? socialCustom
        : currentSettings.social.custom,
    },
    footer: currentSettings.footer,
  });

  try {
    await saveSiteSettingsRecord(settings);
    revalidateHome();
    revalidatePath("/recursos");
    revalidatePath("/libros", "layout");
    return { ok: true };
  } catch (error) {
    return { ok: false, message: settingsStorageMessage(error) };
  }
}

export async function saveBookNotes(formData: FormData): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const parseNotes = (name: string): string[] => {
    const raw = String(formData.get(name) ?? "");
    try {
      const list: unknown = JSON.parse(raw);
      if (!Array.isArray(list)) return [];
      return list
        .map((item) => String(item).trim().slice(0, 320))
        .filter(Boolean)
        .slice(0, 6);
    } catch {
      return [];
    }
  };

  try {
    const current = await readSiteSettingsRecord();
    await saveSiteSettingsRecord({
      ...current,
      bookNotes: {
        es: parseNotes("notesEs"),
        en: parseNotes("notesEn"),
      },
    });
    revalidateHome();
    revalidatePath("/libros", "layout");
    return { ok: true };
  } catch (error) {
    return { ok: false, message: settingsStorageMessage(error) };
  }
}

export async function saveSiteMedia(formData: FormData): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const key = String(formData.get("key") ?? "").trim();
  if (!isSiteMediaKey(key)) {
    return { ok: false, message: "Imagen desconocida." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Elige una imagen antes de guardar." };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, message: "La imagen supera 8 MB." };
  }

  const extension = siteMediaExtension(file.type);
  if (!extension) {
    return { ok: false, message: "Usa JPG, PNG, WebP o AVIF." };
  }

  try {
    await saveSiteMediaRecord(
      key,
      Buffer.from(await file.arrayBuffer()),
      file.type,
    );
    revalidateHome();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: settingsStorageMessage(error) };
  }
}

function faviconTypeFromFile(file: File): string | null {
  const name = file.name.toLowerCase();
  if (file.type === "image/png" || name.endsWith(".png")) return "image/png";
  if (file.type === "image/jpeg" || name.endsWith(".jpg") || name.endsWith(".jpeg")) {
    return "image/jpeg";
  }
  if (file.type === "image/svg+xml" || name.endsWith(".svg")) {
    return "image/svg+xml";
  }
  if (
    file.type === "image/x-icon" ||
    file.type === "image/vnd.microsoft.icon" ||
    name.endsWith(".ico")
  ) {
    return "image/x-icon";
  }
  return null;
}

/** Sube un único favicon; se sirve versionado para evitar caché vieja. */
export async function saveFavicon(formData: FormData): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, message: "Elegí un archivo antes de guardar." };
  }
  if (file.size > MAX_FAVICON_BYTES) {
    return { ok: false, message: "El favicon supera 2 MB." };
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const contentType =
    detectFaviconContentType(bytes) ?? faviconTypeFromFile(file);
  if (!contentType) {
    return { ok: false, message: "Usá un archivo PNG, JPG, SVG o ICO." };
  }

  try {
    await saveSiteMediaRecord("favicon", bytes, contentType);
    revalidateHome();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: settingsStorageMessage(error) };
  }
}

export async function removeFavicon(): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  try {
    await deleteSiteMediaRecord("favicon");
    revalidateHome();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: settingsStorageMessage(error) };
  }
}

export async function removeSiteMedia(key: string): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }
  if (!isSiteMediaKey(key)) {
    return { ok: false, message: "Imagen desconocida." };
  }

  try {
    await deleteSiteMediaRecord(key);
    revalidateHome();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: settingsStorageMessage(error) };
  }
}


/** Guarda el enlace de un banner del footer sin tocar el resto de textos. */
export async function saveFooterBannerLink(
  formData: FormData,
): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const key = String(formData.get("key") ?? "").trim();
  if (key !== "footer-1" && key !== "footer-2") {
    return { ok: false, message: "Banner desconocido." };
  }

  const href = String(formData.get("href") ?? "").trim().slice(0, 1000);
  if (href && !normalizeNewsHref(href)) {
    return {
      ok: false,
      message:
        "El enlace debe empezar por https://, http://, / o #.",
    };
  }

  try {
    const current = await readSiteSettingsRecord();
    const settings = normalizeSiteSettings(current);
    if (key === "footer-1") {
      settings.footer.banner1Href = href;
    } else {
      settings.footer.banner2Href = href;
    }
    await saveSiteSettingsRecord(settings);
    revalidateHome();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: settingsStorageMessage(error) };
  }
}


/* -------------------------------------------------------------------------- */
/* Botón de compra                                                            */
/* -------------------------------------------------------------------------- */

/** Guarda el texto del botón de compra (ES/EN) que se muestra en la ficha. */
export async function saveShopSettings(
  formData: FormData,
): Promise<PanelResult> {
  if (!(await isPanelAdmin())) {
    return { ok: false, message: "La sesión caducó. Vuelve a entrar." };
  }

  const buyLabel = String(formData.get("buyLabel") ?? "")
    .trim()
    .slice(0, 60);
  const buyLabelEn = String(formData.get("buyLabelEn") ?? "")
    .trim()
    .slice(0, 60);

  if (!buyLabel) {
    return { ok: false, message: "Escribe el texto del botón en español." };
  }

  try {
    const current = await readSiteSettingsRecord();
    const settings = normalizeSiteSettings({
      ...current,
      shop: {
        ...current.shop,
        buyLabel,
        buyLabelEn: buyLabelEn || current.shop.buyLabelEn,
      },
    });

    await saveSiteSettingsRecord(settings);
    revalidatePath("/libros", "layout");
    revalidateHome();
    return { ok: true };
  } catch (error) {
    return { ok: false, message: settingsStorageMessage(error) };
  }
}
