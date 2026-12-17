"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  bookCoverRatio,
  bookCoverSize,
  bookCoverUrl,
  bookDetailMax,
  bookFeatureRatio,
  bookFeatureSize,
  bookMax,
  bookMediaUrlMax,
  bookSeoDescriptionMax,
  bookSeoTitleMax,
  bookSlugFromTitle,
  bookSlugMax,
  bookSlideRatio,
  bookSlideSize,
  bookTitleMax,
  normalizeBookSlug,
  bookTopicMax,
  bookUrlMax,
  type BookEndConfig,
  type BookMediaItem,
  type BookMediaType,
  type BookRecord,
} from "@/content/books";
import { bookPath } from "@/lib/routes";
import { deleteBook, moveBook, saveBook, saveBookNotes } from "./actions";
import { SlugField } from "./slug-field";
import type { BookNotes } from "@/content/site-settings";

type Notice = { tone: "ok" | "error"; text: string } | null;

type Item = BookRecord & { key: string };

type SavedBookInfo = {
  title: string;
  slug: string;
  hasImage: boolean;
  cover: string;
  topicsCount: number;
  priceArs: string;
  priceUsd: string;
  seoTitle: string;
  seoDescription: string;
  end: Omit<BookEndConfig, "image">;
};

type TopicDraft = {
  title: string;
  subtitle: string;
  from: number;
  to: number;
  images: MediaDraft[];
};

type MediaDraft = {
  key: string;
  id: number | null;
  type: BookMediaType;
  url: string;
  preview: string;
  fallback: string;
  file: File | null;
  stored: boolean;
};

function toItem(book: BookRecord): Item {
  return { ...book, key: `book-${book.id}` };
}

function mediaDraft(
  media: BookMediaItem | null,
  key: string,
): MediaDraft | null {
  if (!media) return null;
  return {
    key,
    id: media.id,
    type: media.type,
    url: media.url,
    preview: media.src,
    fallback: media.src,
    file: null,
    stored: Boolean(media.id && !media.url),
  };
}

type MediaPatch = Partial<
  Pick<MediaDraft, "type" | "url" | "file" | "preview">
>;

function revokePreview(url: string) {
  if (url.startsWith("blob:")) URL.revokeObjectURL(url);
}

function applyMediaPatch(draft: MediaDraft, patch: MediaPatch): MediaDraft {
  const next: MediaDraft = { ...draft, ...patch };

  if (patch.type && patch.type !== draft.type) {
    revokePreview(next.preview);
    next.file = null;
    next.preview = next.url || next.fallback;
    return next;
  }

  if ("file" in patch) {
    if (patch.preview !== draft.preview) revokePreview(draft.preview);
    next.preview =
      patch.preview !== undefined
        ? patch.preview
        : patch.file
          ? URL.createObjectURL(patch.file)
          : next.url || draft.fallback;
    return next;
  }

  if (patch.url !== undefined && !draft.file) {
    next.preview = patch.url || draft.fallback;
  }

  if (patch.preview !== undefined && patch.preview !== next.preview) {
    revokePreview(next.preview);
    next.preview = patch.preview;
  }

  return next;
}

const MAX_IMAGE_UPLOAD_BYTES = 8 * 1024 * 1024;
const IMAGE_COMPRESSION_THRESHOLD = 2.5 * 1024 * 1024;
const MAX_IMAGE_SIDE = 2400;
const MAX_TOTAL_UPLOAD_BYTES = 30 * 1024 * 1024;

/**
 * Las fotos de teléfono suelen pesar varios MB. Si se suben varias juntas,
 * el body de la server action supera el límite y el guardado falla. Las
 * reducimos en el navegador antes de mandarlas.
 */
async function prepareImageFile(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;

  let bitmap: ImageBitmap | null = null;

  try {
    bitmap = await createImageBitmap(file);
    const maxSide = Math.max(bitmap.width, bitmap.height);
    const needsResize = maxSide > MAX_IMAGE_SIDE;
    const needsCompression = file.size > IMAGE_COMPRESSION_THRESHOLD;

    /* Las imágenes enormes pero livianas también congelan el panel al
       mostrarse en la miniatura. Se reducen por dimensiones, no solo por MB. */
    if (!needsResize && !needsCompression) return file;

    const scale = Math.min(1, MAX_IMAGE_SIDE / maxSide);
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return file;

    context.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), "image/webp", 0.85);
    });
    if (!blob) return file;

    const type = blob.type || "image/webp";
    const extension = type === "image/png" ? "png" : "webp";
    const name = `${file.name.replace(/\.[^.]+$/, "")}.${extension}`;
    return new File([blob], name, { type });
  } catch {
    return file;
  } finally {
    bitmap?.close?.();
  }
}

function MediaRow({
  media,
  label,
  onUpdate,
  onRemove,
  imageOnly = false,
}: {
  media: MediaDraft;
  label: string;
  onUpdate: (patch: MediaPatch) => void;
  onRemove: () => void;
  imageOnly?: boolean;
}) {
  const [preparing, setPreparing] = useState(false);
  const prepareToken = useRef(0);

  useEffect(() => {
    return () => {
      prepareToken.current += 1;
    };
  }, []);

  return (
    <li className="pnl-media__row">
      <span className="pnl-media__thumb">
        {media.preview ? (
          media.type === "video" ? (
            <video src={media.preview} muted playsInline preload="metadata" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={media.preview} alt="" loading="lazy" decoding="async" />
          )
        ) : preparing ? (
          <span className="pnl-media__thumb-loading">…</span>
        ) : null}
      </span>

      <div className="pnl-media__fields">
        <div className="pnl-media__line">
          <span className="pnl-media__label">{label}</span>
          {imageOnly ? null : (
            <select
              value={media.type}
              onChange={(event) =>
                onUpdate({ type: event.target.value as BookMediaType })
              }
              aria-label={`Tipo de ${label}`}
            >
              <option value="image">Imagen</option>
              <option value="video">Vídeo</option>
            </select>
          )}
          <button
            type="button"
            className="pnl-btn pnl-btn--ghost pnl-btn--small"
            onClick={onRemove}
          >
            Quitar
          </button>
        </div>

        {media.file || media.stored ? (
          <p className="pnl-hint">
            {media.file ? "Archivo nuevo, listo para guardar." : "Archivo subido."}
            {media.file ? (
              <>
                {" "}
                <button
                  type="button"
                  className="pnl-media__link"
                  onClick={() => {
                    prepareToken.current += 1;
                    setPreparing(false);
                    onUpdate({ file: null });
                  }}
                >
                  Volver a URL
                </button>
              </>
            ) : null}
          </p>
        ) : (
          <input
            value={media.url}
            onChange={(event) => onUpdate({ url: event.target.value })}
            maxLength={bookMediaUrlMax}
            placeholder="https://… o /media/…"
            spellCheck={false}
            aria-label={`URL de ${label}`}
          />
        )}

        <label className="pnl-media__file">
          <span>
            {preparing
              ? "Optimizando…"
              : media.file
                ? "Cambiar archivo"
                : "Subir archivo"}
          </span>
          <input
            type="file"
            accept={
              media.type === "video"
                ? "video/mp4,video/webm"
                : "image/jpeg,image/png,image/webp"
            }
            disabled={preparing}
            onChange={(event) => {
              const next = event.target.files?.[0] ?? null;
              event.currentTarget.value = "";
              const token = ++prepareToken.current;

              if (!next) {
                setPreparing(false);
                onUpdate({ file: null });
                return;
              }

              setPreparing(true);
              /* El archivo original queda guardado desde ya para que no se
                 pierda si se guarda mientras se optimiza. La miniatura no se
                 crea hasta tener la versión reducida: mostrar una imagen
                 enorme acá es lo que congelaba el panel. */
              onUpdate({ file: next, preview: "" });
              void prepareImageFile(next)
                .then((prepared) => {
                  if (token !== prepareToken.current) return;
                  setPreparing(false);
                  onUpdate({
                    file: prepared,
                    preview: URL.createObjectURL(prepared),
                  });
                })
                .catch(() => {
                  if (token !== prepareToken.current) return;
                  setPreparing(false);
                });
            }}
          />
        </label>
      </div>
    </li>
  );
}

function MediaAdder({
  label,
  onAdd,
  imageOnly = false,
}: {
  label: string;
  onAdd: (media: MediaDraft) => void;
  imageOnly?: boolean;
}) {
  const [type, setType] = useState<BookMediaType>("image");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [preparing, setPreparing] = useState(false);
  const counter = useRef(0);
  const prepareToken = useRef(0);

  useEffect(() => {
    return () => {
      prepareToken.current += 1;
    };
  }, []);

  const pickFile = async (next: File | undefined) => {
    const token = ++prepareToken.current;
    if (preview.startsWith("blob:")) URL.revokeObjectURL(preview);
    if (!next) {
      setFile(null);
      setPreview("");
      setPreparing(false);
      return;
    }

    setPreparing(true);
    try {
      const prepared = await prepareImageFile(next);
      if (token !== prepareToken.current) return;
      setFile(prepared);
      setPreview(URL.createObjectURL(prepared));
    } finally {
      if (token === prepareToken.current) setPreparing(false);
    }
  };

  const add = () => {
    if (preparing || (!file && !bookCoverUrl(url))) return;
    counter.current += 1;
    const previewUrl = preview || bookCoverUrl(url);
    onAdd({
      key: `new-${Date.now()}-${counter.current}`,
      id: null,
      type: imageOnly ? "image" : type,
      url: file ? "" : bookCoverUrl(url),
      preview: previewUrl,
      fallback: "",
      file,
      stored: false,
    });
    setUrl("");
    setFile(null);
    /* No revocamos previewUrl: desde acá lo usa la tarjeta del media.
       Si lo revocábamos, la miniatura recién añadida quedaba rota. */
    setPreview("");
  };

  return (
    <div className="pnl-media__add">
      <span className="pnl-media__label">{label}</span>
      {imageOnly ? null : (
        <select
          value={type}
          onChange={(event) => setType(event.target.value as BookMediaType)}
          aria-label={`Tipo de ${label}`}
        >
          <option value="image">Imagen</option>
          <option value="video">Vídeo</option>
        </select>
      )}
      <input
        value={url}
        onChange={(event) => setUrl(event.target.value)}
        maxLength={bookMediaUrlMax}
        placeholder="https://… o /media/…"
        spellCheck={false}
        aria-label={`URL de ${label}`}
      />
      <label className="pnl-media__file">
        <span>
          {preparing ? "Optimizando…" : file ? file.name : "Archivo"}
        </span>
        <input
          type="file"
          accept={
            type === "video"
              ? "video/mp4,video/webm"
              : "image/jpeg,image/png,image/webp"
          }
          disabled={preparing}
          onChange={(event) => {
            const next = event.target.files?.[0];
            event.currentTarget.value = "";
            void pickFile(next);
          }}
        />
      </label>
      <button
        type="button"
        className="pnl-btn pnl-btn--ghost pnl-btn--small"
        onClick={add}
        disabled={preparing || (!file && !bookCoverUrl(url))}
      >
        Añadir
      </button>
    </div>
  );
}

function BookCard({
  item,
  index,
  total,
  onSaved,
  onRemoved,
  onMove,
}: {
  item: Item;
  index: number;
  total: number;
  onSaved: (
    id: number,
    hasImage: boolean,
    slug: string,
    info: SavedBookInfo,
  ) => void;
  onRemoved: () => Promise<void>;
  onMove: (direction: "up" | "down") => Promise<void>;
}) {
  const fileId = useId();
  const fileInput = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(item.title);
  const [detail, setDetail] = useState(item.detail);
  const [detailSubtitle, setDetailSubtitle] = useState(item.detailSubtitle);
  const [seoTitle, setSeoTitle] = useState(item.seoTitle);
  const [seoDescription, setSeoDescription] = useState(item.seoDescription);
  const [slug, setSlug] = useState(item.slug);
  const [slugTouched, setSlugTouched] = useState(Boolean(item.slug));
  const [imageUrl, setImageUrl] = useState(item.imageUrl);
  const [hasImage, setHasImage] = useState(item.hasImage);
  const [version, setVersion] = useState(item.updatedAt);
  const [preview, setPreview] = useState<string | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [step, setStep] = useState(0);
  const [activeTopic, setActiveTopic] = useState(0);
  const steps = ["Portada y ficha", "Slide 1", "Slide 2", "Slide 3"] as const;
  const [topics, setTopics] = useState<TopicDraft[]>(() =>
    item.topics.map((topic, topicIndex) => ({
      ...topic,
      images: (topic.images ?? [])
        .map((media, position) =>
          mediaDraft(media, `t-${topicIndex}-${position}-${media.id}`),
        )
        .filter((media): media is MediaDraft => media !== null),
    })),
  );
  const [gallery, setGallery] = useState<MediaDraft[]>(
    () =>
      item.gallery
        .map((media, position) =>
          mediaDraft(media, `g-${position}-${media.id}`),
        )
        .filter((media): media is MediaDraft => media !== null),
  );
  const [feature1, setFeature1] = useState<MediaDraft | null>(
    mediaDraft(item.feature1, "f1"),
  );
  const [feature2, setFeature2] = useState<MediaDraft | null>(
    mediaDraft(item.feature2, "f2"),
  );
  const [endEyebrow, setEndEyebrow] = useState(item.end.eyebrow);
  const [endTitle, setEndTitle] = useState(item.end.title);
  const [endDescription, setEndDescription] = useState(item.end.description);
  const [endTopics, setEndTopics] = useState<string[]>(item.end.topics);
  const [endPriceArs, setEndPriceArs] = useState(item.end.priceArs);
  const [endPriceUsd, setEndPriceUsd] = useState(item.end.priceUsd);
  const [endBuyUrlArs, setEndBuyUrlArs] = useState(item.end.buyUrlArs);
  const [endBuyUrlUsd, setEndBuyUrlUsd] = useState(item.end.buyUrlUsd);
  const [endWhopPlanIdArs, setEndWhopPlanIdArs] = useState(
    item.end.whopPlanIdArs,
  );
  const [endWhopPlanIdUsd, setEndWhopPlanIdUsd] = useState(
    item.end.whopPlanIdUsd,
  );
  const [endImage, setEndImage] = useState<MediaDraft | null>(
    mediaDraft(item.end.image, "endImage"),
  );
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, setSaving] = useState(false);
  const [preparingCover, setPreparingCover] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [moving, setMoving] = useState(false);

  const validUrl = bookCoverUrl(imageUrl);
  const src = preview
    ? preview
    : validUrl
      ? validUrl
      : item.id && hasImage
        ? `/api/book/${item.id}?v=${encodeURIComponent(version)}`
        : "";

  const updateTopic = (
    position: number,
    patch: Partial<Omit<TopicDraft, "images">>,
  ) => {
    setTopics((current) =>
      current.map((topic, currentPosition) =>
        currentPosition === position ? { ...topic, ...patch } : topic,
      ),
    );
  };

  const addTopic = () => {
    if (topics.length >= bookTopicMax) return;
    setTopics((current) => [
      ...current,
      { title: "", subtitle: "", from: 0, to: 0, images: [] },
    ]);
  };

  const addTopicImage = (position: number, media: MediaDraft) => {
    setTopics((current) =>
      current.map((topic, currentPosition) =>
        currentPosition === position
          ? { ...topic, images: [...topic.images, media] }
          : topic,
      ),
    );
  };

  const removeTopicImage = (position: number, imageIndex: number) => {
    setTopics((current) =>
      current.map((topic, currentPosition) =>
        currentPosition === position
          ? {
              ...topic,
              images: topic.images.filter(
                (_, currentImage) => currentImage !== imageIndex,
              ),
            }
          : topic,
      ),
    );
  };

  const removeTopic = (position: number) => {
    setTopics((current) =>
      current.filter((_, currentPosition) => currentPosition !== position),
    );
  };

  const addEndTopic = () => {
    setEndTopics((current) =>
      current.length >= 40 ? current : [...current, ""],
    );
  };

  const updateEndTopic = (position: number, value: string) => {
    setEndTopics((current) =>
      current.map((topic, currentPosition) =>
        currentPosition === position ? value : topic,
      ),
    );
  };

  const removeEndTopic = (position: number) => {
    setEndTopics((current) =>
      current.filter((_, currentPosition) => currentPosition !== position),
    );
  };

  const updateGallery = (position: number, patch: Partial<MediaDraft>) => {
    setGallery((current) =>
      current.map((media, currentPosition) =>
        currentPosition === position ? applyMediaPatch(media, patch) : media,
      ),
    );
  };

  const mediaPayload = () => {
    const serialize = (media: MediaDraft) => ({
      key: media.key,
      id: media.id,
      type: media.type,
      url: media.file ? "" : media.url,
    });
    return {
      gallery: gallery
        .filter((media) => media.file || media.url || media.stored)
        .map(serialize),
      feature1: feature1 ? serialize(feature1) : null,
      feature2: feature2 ? serialize(feature2) : null,
      endImage: endImage ? serialize(endImage) : null,
      topics: topics.map((topic, index) => ({
        index,
        items: topic.images
          .filter((media) => media.file || media.url || media.stored)
          .map(serialize),
      })),
    };
  };

  const appendMediaFiles = (formData: FormData) => {
    const all = [
      ...gallery,
      ...(feature1 ? [feature1] : []),
      ...(feature2 ? [feature2] : []),
      ...(endImage ? [endImage] : []),
      ...topics.flatMap((topic) => topic.images),
    ];
    for (const media of all) {
      if (media.file) {
        formData.set(`mediaFile:${media.key}`, media.file);
      }
    }
    formData.set("media", JSON.stringify(mediaPayload()));
  };

  const onSave = async (formData: FormData) => {
    setSaving(true);
    setNotice(null);

    try {
      formData.set("id", item.id ? String(item.id) : "");
      formData.set("title", title);
      formData.set("slug", slug);
      formData.set("detail", detail);
      formData.set("detailTitle", "");
      formData.set("detailSubtitle", detailSubtitle);
      formData.set("seoTitle", seoTitle);
      formData.set("seoDescription", seoDescription);
      formData.set("imageUrl", imageUrl);
      formData.set("topics", JSON.stringify(
        topics.map((topic) => ({
          title: topic.title,
          subtitle: topic.subtitle,
          from: topic.from,
          to: topic.to,
        })),
      ));
      formData.set("endEyebrow", endEyebrow);
      formData.set("endTitle", endTitle);
      formData.set("endDescription", endDescription);
      formData.set("endPriceArs", endPriceArs);
      formData.set("endPriceUsd", endPriceUsd);
      formData.set("endBuyUrlArs", endBuyUrlArs);
      formData.set("endBuyUrlUsd", endBuyUrlUsd);
      formData.set("endWhopPlanIdArs", endWhopPlanIdArs);
      formData.set("endWhopPlanIdUsd", endWhopPlanIdUsd);
      formData.set("endTopics", JSON.stringify(endTopics));
      if (coverFile) formData.set("file", coverFile);
      appendMediaFiles(formData);

      const pendingFiles = [
        ...(coverFile ? [coverFile] : []),
        ...gallery.flatMap((media) => (media.file ? [media.file] : [])),
        ...(feature1?.file ? [feature1.file] : []),
        ...(feature2?.file ? [feature2.file] : []),
        ...(endImage?.file ? [endImage.file] : []),
        ...topics.flatMap((topic) =>
          topic.images.flatMap((media) => (media.file ? [media.file] : [])),
        ),
      ];
      const totalBytes = pendingFiles.reduce(
        (total, file) => total + file.size,
        0,
      );
      if (totalBytes > MAX_TOTAL_UPLOAD_BYTES) {
        setNotice({
          tone: "error",
          text: "Los archivos superan 30 MB en total. Probá con imágenes más livianas.",
        });
        return;
      }

      const result = await saveBook(formData);
      if (!result.ok) {
        setNotice({ tone: "error", text: result.message });
        return;
      }

      const uploaded = Boolean(coverFile);
      const url = bookCoverUrl(imageUrl);
      const coverChanged = uploaded || Boolean(url);
      const nextVersion = coverChanged ? String(Date.now()) : version;
      const savedSlug = result.slug ?? slug;
      /* La portada nueva vive en Cloudinary: el servidor devuelve su URL directa. */
      const withImage = result.hasImage ?? Boolean(coverFile);
      const savedUrl = result.imageUrl ?? "";
      const cover =
        savedUrl ||
        (withImage ? `/api/book/${result.id}?v=${nextVersion}` : "");
      setHasImage(withImage);
      if (uploaded) {
        setImageUrl(savedUrl);
        setCoverFile(null);
        if (fileInput.current) fileInput.current.value = "";
      } else if (savedUrl && savedUrl !== imageUrl) {
        setImageUrl(savedUrl);
      }
      setVersion(nextVersion);
      setPreview(null);
      if (result.slug) {
        setSlug(result.slug);
        setSlugTouched(true);
      }
      if (result.media) {
        setGallery(
          result.media.gallery
            .map((media, position) =>
              mediaDraft(media, `g-${position}-${media.id}`),
            )
            .filter((media): media is MediaDraft => media !== null),
        );
        setFeature1(mediaDraft(result.media.feature1, "f1"));
        setFeature2(mediaDraft(result.media.feature2, "f2"));
        if (result.media.endImage !== undefined) {
          setEndImage(mediaDraft(result.media.endImage, "endImage"));
        }
        if (result.media.topics) {
          const topicImages = result.media.topics;
          setTopics((current) =>
            current.map((topic, topicIndex) => {
              const saved = topicImages[topicIndex];
              if (!saved) return topic;
              return {
                ...topic,
                images: saved
                  .map((media, position) =>
                    mediaDraft(
                      media,
                      `t-${topicIndex}-${position}-${media.id}`,
                    ),
                  )
                  .filter((media): media is MediaDraft => media !== null),
              };
            }),
          );
        }
      }
      onSaved(result.id, withImage, savedSlug, {
        title,
        slug: savedSlug,
        hasImage: withImage,
        cover,
        topicsCount: topics.length,
        priceArs: endPriceArs,
        priceUsd: endPriceUsd,
        seoTitle: seoTitle.trim(),
        seoDescription: seoDescription.trim(),
        end: {
          eyebrow: endEyebrow,
          title: endTitle,
          description: endDescription,
          topics: endTopics,
          priceArs: endPriceArs,
          priceUsd: endPriceUsd,
          buyUrlArs: endBuyUrlArs,
          buyUrlUsd: endBuyUrlUsd,
          whopPlanIdArs: endWhopPlanIdArs,
          whopPlanIdUsd: endWhopPlanIdUsd,
        },
      });
      setNotice({ tone: "ok", text: "Libro guardado." });
    } catch (error) {
      setNotice({
        tone: "error",
        text:
          error instanceof Error
            ? `No se pudo guardar: ${error.message}`
            : "No se pudo guardar. Intentá de nuevo.",
      });
    } finally {
      setSaving(false);
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;

    /* El input nativo también va en el FormData. Lo limpiamos para que solo
       viaje el archivo ya optimizado que guardamos en el estado. */
    if (fileInput.current) fileInput.current.value = "";

    setPreparingCover(true);
    try {
      const prepared = await prepareImageFile(file);
      if (prepared.size > MAX_IMAGE_UPLOAD_BYTES) {
        setNotice({
          tone: "error",
          text: "La portada supera 8 MB incluso después de optimizarla.",
        });
        return;
      }
      setCoverFile(prepared);
      setPreview((current) => {
        if (current) URL.revokeObjectURL(current);
        return URL.createObjectURL(prepared);
      });
      setNotice(null);
    } finally {
      setPreparingCover(false);
    }
  };

  const clearFile = () => {
    setCoverFile(null);
    setPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    if (fileInput.current) fileInput.current.value = "";
    setNotice(null);
  };

  const onRemove = async () => {
    if (!window.confirm("¿Quitar este libro? Esta acción no se puede deshacer.")) {
      return;
    }
    setRemoving(true);
    await onRemoved();
    setRemoving(false);
  };

  const onNudge = async (direction: "up" | "down") => {
    setMoving(true);
    await onMove(direction);
    setMoving(false);
  };

  return (
    <article className="pnl-books__card">
      <div className="pnl-books__media">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" loading="lazy" decoding="async" />
        ) : (
          <span className="pnl-news__empty">Sin portada</span>
        )}
        <span className="pnl-books__ratio">3:4</span>
      </div>

      <div className="pnl-news__body">
        <div className="pnl-news__head">
          <p className="pnl-news__num">Libro {index + 1}</p>
          <div className="pnl-news__tools">
            <button
              type="button"
              className="pnl-btn pnl-btn--ghost pnl-btn--small pnl-news__tool"
              onClick={() => onNudge("up")}
              disabled={index === 0 || moving}
              aria-label="Subir libro"
            >
              ↑
            </button>
            <button
              type="button"
              className="pnl-btn pnl-btn--ghost pnl-btn--small pnl-news__tool"
              onClick={() => onNudge("down")}
              disabled={index === total - 1 || moving}
              aria-label="Bajar libro"
            >
              ↓
            </button>
          </div>
        </div>

        <p className="pnl-books__url">
          Página de detalle:{" "}
          {normalizeBookSlug(slug) ? (
            <a
              href={bookPath(normalizeBookSlug(slug))}
              target="_blank"
              rel="noreferrer"
            >
              {bookPath(normalizeBookSlug(slug))}
            </a>
          ) : (
            <span>se crea al guardar</span>
          )}
        </p>

        <form
          className="pnl-news__form"
          onSubmit={(event) => {
            event.preventDefault();
            void onSave(new FormData(event.currentTarget));
          }}
        >
          <input type="hidden" name="id" value={item.id || ""} />
          <input
            type="hidden"
            name="topics"
            value={JSON.stringify(
              topics.map((topic) => ({
                title: topic.title,
                subtitle: topic.subtitle,
                from: topic.from,
                to: topic.to,
              })),
            )}
          />

          <div className="pnl-steps" role="tablist" aria-label="Pasos del libro">
            {steps.map((label, position) => (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={step === position}
                className="pnl-steps__item"
                data-active={step === position ? "true" : "false"}
                onClick={() => setStep(position)}
              >
                <span>{String(position + 1).padStart(2, "0")}</span>
                {label}
              </button>
            ))}
          </div>

          <p className="pnl-hint">
            Las imágenes grandes se optimizan automáticamente antes de guardar.
          </p>

          <div className="pnl-step-panel" hidden={step !== 0}>
            <label className="pnl-field">
              <span>Título del libro</span>
              <input
                name="title"
                value={title}
                onChange={(event) => {
                  const value = event.target.value;
                  setTitle(value);
                  if (!slugTouched) setSlug(bookSlugFromTitle(value));
                }}
                maxLength={bookTitleMax}
                placeholder="Ej. Window Seat"
              />
            </label>

            <SlugField
              prefix="/libros/"
              value={slug}
              onChange={(value) => {
                setSlugTouched(true);
                setSlug(value);
              }}
              placeholder="window-seat"
              maxLength={bookSlugMax}
              hint="Dirección limpia de la ficha. Se genera desde el título si lo dejás vacío; solo letras, números y guiones."
            />

            <label className="pnl-field">
              <span>Descripción</span>
              <textarea
                name="detail"
                value={detail}
                onChange={(event) => setDetail(event.target.value)}
                maxLength={bookDetailMax}
                rows={4}
                placeholder="Texto largo que aparece en la ficha del libro"
                className="pnl-books__textarea"
              />
            </label>

            <label className="pnl-field">
              <span>Título SEO</span>
              <input
                name="seoTitle"
                value={seoTitle}
                onChange={(event) => setSeoTitle(event.target.value)}
                maxLength={bookSeoTitleMax}
                placeholder="Ej. Window Seat — Guía de dibujo"
              />
            </label>

            <label className="pnl-field">
              <span>Descripción SEO</span>
              <textarea
                name="seoDescription"
                value={seoDescription}
                onChange={(event) => setSeoDescription(event.target.value)}
                maxLength={bookSeoDescriptionMax}
                rows={3}
                placeholder="Cómo aparece esta ficha en Google"
                className="pnl-books__textarea"
              />
            </label>
            <p className="pnl-hint">
              Si los dejás vacíos, se usan el título y la descripción del
              libro. Recomendado: título hasta 60 caracteres y descripción
              hasta 155.
            </p>

            {preview ? (
              <p className="pnl-hint">
                Usando la portada elegida. La URL está oculta mientras haya un
                archivo local.
              </p>
            ) : (
              <label className="pnl-field">
                <span>Portada por URL</span>
                <input
                  name="imageUrl"
                  value={imageUrl}
                  onChange={(event) => setImageUrl(event.target.value)}
                  maxLength={bookUrlMax}
                  placeholder="https://… o /media/…"
                  spellCheck={false}
                />
              </label>
            )}

            <label className="pnl-file" htmlFor={fileId}>
              <span>
                {hasImage || validUrl || preview
                  ? "Cambiar portada"
                  : "Añadir portada"}
              </span>
              <input
                ref={fileInput}
                id={fileId}
                name="file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => void onFile(event.target.files?.[0])}
              />
            </label>

            {preview ? (
              <button
                type="button"
                className="pnl-btn pnl-btn--ghost pnl-btn--small"
                onClick={clearFile}
              >
                Quitar portada local
              </button>
            ) : null}

            <p className="pnl-hint">
              Portada {bookCoverRatio} · {bookCoverSize} recomendado.
            </p>

            <div className="pnl-books__topics">
              <div className="pnl-books__topics-head">
                <span>Temas y páginas</span>
                <button
                  type="button"
                  className="pnl-btn pnl-btn--ghost pnl-btn--small"
                  onClick={addTopic}
                  disabled={topics.length >= bookTopicMax}
                >
                  Añadir tema
                </button>
              </div>

              {topics.length === 0 ? (
                <p className="pnl-hint">
                  Añade los temas del libro. Cada uno tendrá su subtítulo e
                  imágenes en el slide 2.
                </p>
              ) : (
                <ul className="pnl-books__topic-list">
                  {topics.map((topic, position) => (
                    <li className="pnl-books__topic" key={position}>
                      <div className="pnl-books__topic-main">
                        <input
                          value={topic.title}
                          onChange={(event) =>
                            updateTopic(position, { title: event.target.value })
                          }
                          maxLength={120}
                          placeholder={`Tema ${position + 1}`}
                          aria-label={`Título del tema ${position + 1}`}
                        />
                        <label>
                          <span>De</span>
                          <input
                            type="number"
                            min={0}
                            max={9999}
                            value={topic.from}
                            onChange={(event) =>
                              updateTopic(position, {
                                from: Number(event.target.value) || 0,
                              })
                            }
                            aria-label={`Página inicial del tema ${position + 1}`}
                          />
                        </label>
                        <label>
                          <span>A</span>
                          <input
                            type="number"
                            min={0}
                            max={9999}
                            value={topic.to}
                            onChange={(event) =>
                              updateTopic(position, {
                                to: Number(event.target.value) || 0,
                              })
                            }
                            aria-label={`Página final del tema ${position + 1}`}
                          />
                        </label>
                        <button
                          type="button"
                          className="pnl-books__topic-remove"
                          onClick={() => removeTopic(position)}
                          aria-label={`Quitar tema ${position + 1}`}
                        >
                          ×
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="pnl-step-panel" hidden={step !== 1}>
            <label className="pnl-field">
              <span>Título del contenido</span>
              <input
                value={title || "Se usará el título del libro"}
                readOnly
                aria-readonly="true"
                className="pnl-books__locked"
              />
            </label>
            <p className="pnl-hint">
              Se rellena automáticamente con el título del libro y no se puede
              cambiar.
            </p>

            <label className="pnl-field">
              <span>Descripción del slide 1</span>
              <textarea
                name="detailSubtitle"
                value={detailSubtitle || detail}
                onChange={(event) => setDetailSubtitle(event.target.value)}
                maxLength={400}
                rows={3}
                placeholder="Se rellena con la descripción de la ficha"
                className="pnl-books__textarea"
              />
            </label>
            <p className="pnl-hint">
              Parte de la descripción de la ficha, pero puedes cambiarla solo
              para este slide.
            </p>

            <div className="pnl-media">
              <div className="pnl-books__topics-head">
                <span>Carrusel del slide 1</span>
                <span className="pnl-hint">{gallery.length} / 8</span>
              </div>
              <p className="pnl-hint">
                Imágenes o vídeos, en orden. {bookSlideRatio} ·{" "}
                {bookSlideSize} recomendado. Si está vacío se usa la portada.
              </p>
              {gallery.length > 0 ? (
                <ul className="pnl-media__list">
                  {gallery.map((media, position) => (
                    <MediaRow
                      key={media.key}
                      media={media}
                      label={`Diapositiva ${position + 1}`}
                      onUpdate={(patch) => updateGallery(position, patch)}
                      onRemove={() =>
                        setGallery((current) =>
                          current.filter(
                            (_, currentPosition) =>
                              currentPosition !== position,
                          ),
                        )
                      }
                    />
                  ))}
                </ul>
              ) : null}
              {gallery.length < 8 ? (
                <MediaAdder
                  label="Añadir al carrusel"
                  onAdd={(media) =>
                    setGallery((current) => [...current, media])
                  }
                />
              ) : null}
            </div>

            <div className="pnl-media">
              <div className="pnl-books__topics-head">
                <span>Las dos piezas del slide 1</span>
              </div>
              <p className="pnl-hint">
                Cada pieza puede ser imagen o vídeo. {bookFeatureRatio} ·{" "}
                {bookFeatureSize} recomendado.
              </p>

              {feature1 ? (
                <ul className="pnl-media__list">
                  <MediaRow
                    media={feature1}
                    label="Pieza 1"
                    onUpdate={(patch) =>
                      setFeature1((current) =>
                        current ? applyMediaPatch(current, patch) : current,
                      )
                    }
                    onRemove={() => setFeature1(null)}
                  />
                </ul>
              ) : (
                <MediaAdder label="Añadir pieza 1" onAdd={setFeature1} />
              )}

              {feature2 ? (
                <ul className="pnl-media__list">
                  <MediaRow
                    media={feature2}
                    label="Pieza 2"
                    onUpdate={(patch) =>
                      setFeature2((current) =>
                        current ? applyMediaPatch(current, patch) : current,
                      )
                    }
                    onRemove={() => setFeature2(null)}
                  />
                </ul>
              ) : (
                <MediaAdder label="Añadir pieza 2" onAdd={setFeature2} />
              )}
            </div>
          </div>

          <div className="pnl-step-panel" hidden={step !== 2}>
            <div className="pnl-books__topics">
              <div className="pnl-books__topics-head">
                <span>Presentación de cada tema</span>
              </div>
              <p className="pnl-hint">
                Elige un tema y añade las imágenes de su carrusel. Con una sola
                imagen se muestra fija; con dos o más aparece el carrusel.
              </p>
              <p className="pnl-hint">
                Imagen ideal: {bookSlideRatio} · {bookSlideSize}. El marco del
                slide 2 tiene tamaño fijo; si subís otra proporción, la imagen
                se recorta para llenarlo sin mover el contenedor.
              </p>

              {topics.length === 0 ? (
                <p className="pnl-hint">
                  Añade temas en el paso “Portada y ficha”.
                </p>
              ) : (
                <>
                  <div
                    className="pnl-books__topic-tabs"
                    role="tablist"
                    aria-label="Temas del slide 2"
                  >
                    {topics.map((topic, position) => (
                      <button
                        key={`${topic.title}-${position}`}
                        type="button"
                        role="tab"
                        aria-selected={activeTopic === position}
                        className="pnl-books__topic-tab"
                        data-active={activeTopic === position ? "true" : "false"}
                        onClick={() => setActiveTopic(position)}
                      >
                        <b>{String(position + 1).padStart(2, "0")}</b>
                        <span>{topic.title || `Tema ${position + 1}`}</span>
                      </button>
                    ))}
                  </div>

                  {topics[activeTopic] ? (
                    <div className="pnl-books__topic-detail">
                      <p className="pnl-books__topic-name">
                        {topics[activeTopic]?.title ||
                          `Tema ${activeTopic + 1}`}
                      </p>

                      <input
                        className="pnl-books__topic-subtitle"
                        value={topics[activeTopic]?.subtitle ?? ""}
                        onChange={(event) =>
                          updateTopic(activeTopic, {
                            subtitle: event.target.value,
                          })
                        }
                        maxLength={400}
                        placeholder="Subtítulo del tema"
                        aria-label={`Subtítulo del tema ${activeTopic + 1}`}
                      />

                      <div className="pnl-books__topic-images">
                        <span className="pnl-media__label">
                          Carrusel del tema (
                          {topics[activeTopic]?.images.length ?? 0})
                        </span>
                        {(topics[activeTopic]?.images.length ?? 0) > 0 ? (
                          <div className="pnl-books__topic-thumbs">
                            {topics[activeTopic]?.images.map(
                              (media, imageIndex) => (
                                <span
                                  className="pnl-books__topic-thumb"
                                  key={media.key}
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={media.preview} alt="" loading="lazy" decoding="async" />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      removeTopicImage(
                                        activeTopic,
                                        imageIndex,
                                      )
                                    }
                                    aria-label={`Quitar imagen ${imageIndex + 1} del tema ${activeTopic + 1}`}
                                  >
                                    ×
                                  </button>
                                </span>
                              ),
                            )}
                          </div>
                        ) : null}
                        <MediaAdder
                          label="Añadir imagen al tema"
                          imageOnly
                          onAdd={(media) => addTopicImage(activeTopic, media)}
                        />
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </div>

          <div className="pnl-step-panel" hidden={step !== 3}>
            <div className="pnl-media">
              <div className="pnl-books__topics-head">
                <span>Slide 3 · Oferta final</span>
              </div>
              <p className="pnl-hint">
                Se muestra al final de la ficha. Los temas del libro se añaden
                automáticamente; aquí puedes sumar otros.
              </p>
              <p className="pnl-hint">
                Las notas al pie (descarga, compra y devoluciones) se editan una
                vez para todos los libros, en la sección Libros.
              </p>

              <label className="pnl-field">
                <span>Rótulo</span>
                <input
                  name="endEyebrow"
                  value={endEyebrow}
                  onChange={(event) => setEndEyebrow(event.target.value)}
                  maxLength={90}
                  placeholder="Todo junto"
                />
              </label>

              <label className="pnl-field">
                <span>Título</span>
                <input
                  name="endTitle"
                  value={endTitle}
                  onChange={(event) => setEndTitle(event.target.value)}
                  maxLength={90}
                  placeholder="Libro completo"
                />
              </label>

              <label className="pnl-field">
                <span>Descripción</span>
                <textarea
                  name="endDescription"
                  value={endDescription}
                  onChange={(event) => setEndDescription(event.target.value)}
                  maxLength={800}
                  rows={4}
                  placeholder="Texto que aparece en la oferta final"
                  className="pnl-books__textarea"
                />
              </label>

              <div className="pnl-books__end-prices">
                <label className="pnl-field">
                  <span>Precio ARS</span>
                  <input
                    name="endPriceArs"
                    value={endPriceArs}
                    onChange={(event) => setEndPriceArs(event.target.value)}
                    maxLength={40}
                    placeholder="$24.000 ARS"
                  />
                </label>
                <label className="pnl-field">
                  <span>Precio USD</span>
                  <input
                    name="endPriceUsd"
                    value={endPriceUsd}
                    onChange={(event) => setEndPriceUsd(event.target.value)}
                    maxLength={40}
                    placeholder="$65 USD"
                  />
                </label>
              </div>

              <label className="pnl-field">
                <span>Link de venta en Argentina (ARS)</span>
                <input
                  name="endBuyUrlArs"
                  value={endBuyUrlArs}
                  onChange={(event) => setEndBuyUrlArs(event.target.value)}
                  maxLength={1000}
                  placeholder="https://whop.com/..."
                  spellCheck={false}
                />
              </label>
              <label className="pnl-field">
                <span>Link de venta internacional (USD)</span>
                <input
                  name="endBuyUrlUsd"
                  value={endBuyUrlUsd}
                  onChange={(event) => setEndBuyUrlUsd(event.target.value)}
                  maxLength={1000}
                  placeholder="https://whop.com/..."
                  spellCheck={false}
                />
              </label>
              <div className="pnl-books__end-prices">
                <label className="pnl-field">
                  <span>Plan de Whop · Argentina (ARS)</span>
                  <input
                    name="endWhopPlanIdArs"
                    value={endWhopPlanIdArs}
                    onChange={(event) =>
                      setEndWhopPlanIdArs(event.target.value)
                    }
                    maxLength={1000}
                    placeholder="https://whop.com/checkout/plan_…"
                    spellCheck={false}
                  />
                </label>
                <label className="pnl-field">
                  <span>Plan de Whop · Internacional (USD)</span>
                  <input
                    name="endWhopPlanIdUsd"
                    value={endWhopPlanIdUsd}
                    onChange={(event) =>
                      setEndWhopPlanIdUsd(event.target.value)
                    }
                    maxLength={1000}
                    placeholder="https://whop.com/checkout/plan_…"
                    spellCheck={false}
                  />
                </label>
              </div>
              <p className="pnl-hint">
                Cargá un plan para cada región. Quien visite desde Argentina
                ve el plan ARS; el resto del mundo ve el plan USD. Si falta uno,
                se usa el otro como respaldo. Pegá el link de checkout o el Plan
                ID: el panel extrae el <code>plan_…</code>.
              </p>

              <div className="pnl-books__end-topics">
                <span className="pnl-media__label">Temas incluidos</span>
                <div className="pnl-books__chips">
                  {topics.map((topic, position) => (
                    <span key={`${topic.title}-${position}`}>
                      {topic.title || `Tema ${position + 1}`}
                    </span>
                  ))}
                </div>

                {endTopics.map((topic, position) => (
                  <div className="pnl-books__end-topic" key={position}>
                    <input
                      value={topic}
                      onChange={(event) =>
                        updateEndTopic(position, event.target.value)
                      }
                      maxLength={120}
                      placeholder="Tema extra"
                      aria-label={`Tema extra ${position + 1}`}
                    />
                    <button
                      type="button"
                      className="pnl-books__topic-remove"
                      onClick={() => removeEndTopic(position)}
                      aria-label={`Quitar tema extra ${position + 1}`}
                    >
                      ×
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  className="pnl-btn pnl-btn--ghost pnl-btn--small"
                  onClick={addEndTopic}
                  disabled={endTopics.length >= 40}
                >
                  Añadir tema extra
                </button>
                <input
                  type="hidden"
                  name="endTopics"
                  value={JSON.stringify(endTopics)}
                />
              </div>

              <span className="pnl-media__label">
                Imagen del libro en el slide 3
              </span>
              {endImage ? (
                <ul className="pnl-media__list">
                  <MediaRow
                    media={endImage}
                    label="Imagen del slide 3"
                    imageOnly
                    onUpdate={(patch) =>
                      setEndImage((current) =>
                        current ? applyMediaPatch(current, patch) : current,
                      )
                    }
                    onRemove={() => setEndImage(null)}
                  />
                </ul>
              ) : (
                <MediaAdder
                  label="Añadir imagen del slide 3"
                  imageOnly
                  onAdd={setEndImage}
                />
              )}
            </div>
          </div>

          <div className="pnl-steps__nav">
            <button
              type="button"
              className="pnl-btn pnl-btn--ghost pnl-btn--small"
              onClick={() => setStep((current) => Math.max(0, current - 1))}
              disabled={step === 0}
            >
              ← Anterior
            </button>
            <span className="pnl-hint">
              Paso {step + 1} de {steps.length}
            </span>
            {step < steps.length - 1 ? (
              <button
                type="button"
                className="pnl-btn pnl-btn--solid pnl-btn--small"
                onClick={() =>
                  setStep((current) => Math.min(steps.length - 1, current + 1))
                }
              >
                Siguiente →
              </button>
            ) : null}
          </div>

          <div className="pnl-news__actions">
            <button
              className="pnl-btn pnl-btn--solid pnl-btn--small"
              type="submit"
              disabled={saving || preparingCover}
            >
              {saving
                ? "Guardando…"
                : preparingCover
                  ? "Preparando…"
                  : "Guardar"}
            </button>
            <button
              type="button"
              className="pnl-btn pnl-btn--ghost pnl-btn--small"
              onClick={onRemove}
              disabled={removing}
            >
              {removing ? "Quitando…" : "Quitar"}
            </button>
          </div>
        </form>

        {notice ? (
          <p className={`pnl-notice pnl-notice--${notice.tone}`} role="status">
            {notice.text}
          </p>
        ) : null}
      </div>

      <aside className="pnl-books__preview">
        <p className="pnl-books__preview-kicker">Vista previa de la ficha</p>
        <h3>{title || "Título del libro"}</h3>
        <p className="pnl-books__preview-desc">
          {detailSubtitle ||
            detail ||
            "Aquí aparecerá la descripción que escribas."}
        </p>
        {topics.length > 0 ? (
          <ol className="pnl-books__preview-topics">
            {topics.map((topic, position) => (
              <li key={position}>
                <b>{String(position + 1).padStart(2, "0")}</b>
                <span>{topic.title || "Tema sin título"}</span>
                <em>
                  Pág. {String(topic.from).padStart(2, "0")} —{" "}
                  {String(topic.to).padStart(2, "0")}
                </em>
              </li>
            ))}
          </ol>
        ) : null}
      </aside>
    </article>
  );
}

function createDraft(key: string): Item {
  return {
    key,
    id: 0,
    slug: "",
    title: "",
    detail: "",
    detailTitle: "",
    detailSubtitle: "",
    seoTitle: "",
    seoDescription: "",
    imageUrl: "",
    hasImage: false,
    code: "",
    note: "",
    price: 0,
    discount: null,
    vertical: true,
    topics: [],
    gallery: [],
    feature1: null,
    feature2: null,
    end: {
      eyebrow: "",
      title: "",
      description: "",
      topics: [],
      priceArs: "",
      priceUsd: "",
      buyUrlArs: "",
      buyUrlUsd: "",
      whopPlanIdArs: "",
      whopPlanIdUsd: "",
      image: null,
    },
    updatedAt: "",
  };
}

function summaryOf(
  item: Item,
  summary: SavedBookInfo | undefined,
): SavedBookInfo {
  return (
    summary ?? {
      title: item.title,
      slug: item.slug,
      hasImage: item.hasImage,
      cover:
        item.imageUrl ||
        (item.hasImage
          ? `/api/book/${item.id}?v=${encodeURIComponent(item.updatedAt)}`
          : ""),
      topicsCount: item.topics.length,
      priceArs: item.end.priceArs,
      priceUsd: item.end.priceUsd,
      seoTitle: item.seoTitle,
      seoDescription: item.seoDescription,
      end: item.end,
    }
  );
}

function BookNotesEditor({ initial }: { initial: BookNotes }) {
  const [es, setEs] = useState(initial.es);
  const [en, setEn] = useState(initial.en);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const update = (lang: "es" | "en", index: number, value: string) => {
    const setter = lang === "es" ? setEs : setEn;
    setter((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? value : item)),
    );
  };

  const add = (lang: "es" | "en") => {
    const setter = lang === "es" ? setEs : setEn;
    setter((current) => (current.length >= 6 ? current : [...current, ""]));
  };

  const remove = (lang: "es" | "en", index: number) => {
    const setter = lang === "es" ? setEs : setEn;
    setter((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const onSave = async (formData: FormData) => {
    setSaving(true);
    setNotice(null);
    const result = await saveBookNotes(formData);
    setSaving(false);
    setNotice(
      result.ok
        ? { tone: "ok", text: "Notas guardadas." }
        : { tone: "error", text: result.message },
    );
  };

  const columns = [
    {
      id: "es" as const,
      title: "Español",
      placeholder: "Nota en español",
      notes: es,
    },
    {
      id: "en" as const,
      title: "English",
      placeholder: "Note in English",
      notes: en,
    },
  ];

  return (
    <section className="pnl-book-notes" aria-labelledby="pnl-book-notes-title">
      <div className="pnl-book-notes__head">
        <div>
          <p className="pnl-kicker">Slide 3 · ficha de libro</p>
          <h3 id="pnl-book-notes-title">Notas al pie · todos los libros</h3>
        </div>
        <span className="pnl-hint">ES / EN</span>
      </div>

      <form action={onSave} className="pnl-book-notes__body">
        <input type="hidden" name="notesEs" value={JSON.stringify(es)} />
        <input type="hidden" name="notesEn" value={JSON.stringify(en)} />

        <p className="pnl-hint">
          Se muestran como bullets al final de la oferta, en la ficha de
          cualquier libro. Podés dejar una lista vacía para ocultarlas.
        </p>

        <div className="pnl-book-notes__cols">
          {columns.map((column) => (
            <div className="pnl-book-notes__col" key={column.id}>
              <div className="pnl-book-notes__col-head">
                <h4>{column.title}</h4>
                <span>{column.notes.length}/6</span>
              </div>

              {column.notes.length === 0 ? (
                <p className="pnl-hint">Sin notas: la lista no se muestra.</p>
              ) : (
                column.notes.map((note, index) => (
                  <div
                    className="pnl-book-notes__row"
                    key={`${column.id}-${index}`}
                  >
                    <textarea
                      className="pnl-books__textarea"
                      value={note}
                      onChange={(event) =>
                        update(column.id, index, event.target.value)
                      }
                      maxLength={320}
                      rows={2}
                      placeholder={column.placeholder}
                      aria-label={`${column.title} · nota ${index + 1}`}
                    />
                    <button
                      type="button"
                      className="pnl-btn pnl-btn--ghost pnl-btn--small"
                      onClick={() => remove(column.id, index)}
                      aria-label={`Quitar ${column.title} nota ${index + 1}`}
                    >
                      Quitar
                    </button>
                  </div>
                ))
              )}

              {column.notes.length < 6 ? (
                <button
                  type="button"
                  className="pnl-btn pnl-btn--ghost pnl-btn--small"
                  onClick={() => add(column.id)}
                >
                  + Añadir nota
                </button>
              ) : null}
            </div>
          ))}
        </div>

        <div className="pnl-book-notes__actions">
          <button
            type="submit"
            className="pnl-btn pnl-btn--solid"
            disabled={saving}
          >
            {saving ? "Guardando…" : "Guardar notas"}
          </button>
          {notice ? (
            <p
              className={`pnl-notice pnl-notice--${notice.tone}`}
              role="status"
            >
              {notice.text}
            </p>
          ) : null}
        </div>
      </form>
    </section>
  );
}

export function PanelBooks({ initial, notes }: { initial: BookRecord[]; notes: BookNotes }) {
  const counter = useRef(0);
  const [items, setItems] = useState<Item[]>(() => initial.map(toItem));
  const [summaries, setSummaries] = useState<Record<string, SavedBookInfo>>({});
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Item | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const openAdd = () => {
    if (items.length >= bookMax) {
      setNotice({
        tone: "error",
        text: `Máximo ${bookMax} libros. Quita uno para añadir otro.`,
      });
      return;
    }
    counter.current += 1;
    setDraft(createDraft(`new-${counter.current}`));
    setAdding(true);
    setNotice(null);
  };

  const closeAdd = () => {
    setAdding(false);
    setDraft(null);
  };

  const handleSaved = (
    key: string,
    id: number,
    hasImage: boolean,
    slug: string,
    info: SavedBookInfo,
  ) => {
    setItems((current) =>
      current.map((item) =>
        item.key === key
          ? {
              ...item,
              id,
              hasImage,
              imageUrl: info.hasImage ? "" : info.cover,
              slug,
              seoTitle: info.seoTitle,
              seoDescription: info.seoDescription,
              end: { ...item.end, ...info.end },
            }
          : item,
      ),
    );
    setSummaries((current) => ({ ...current, [key]: info }));
  };

  const handleAddSaved = (
    id: number,
    hasImage: boolean,
    slug: string,
    info: SavedBookInfo,
  ) => {
    if (!draft) return;
    const key = `book-${id}`;
    const item: Item = {
      ...draft,
      key,
      id,
      slug,
      title: info.title,
      hasImage,
      imageUrl: info.hasImage ? "" : info.cover,
      seoTitle: info.seoTitle,
      seoDescription: info.seoDescription,
      end: { ...draft.end, ...info.end },
    };
    setItems((current) => [...current, item]);
    setSummaries((current) => ({ ...current, [key]: info }));
    closeAdd();
    setNotice({ tone: "ok", text: "Libro creado." });
  };

  const handleRemove = async (key: string, id: number) => {
    if (id) {
      const result = await deleteBook(id);
      if (!result.ok) {
        setNotice({ tone: "error", text: result.message });
        return;
      }
    }
    setItems((current) => current.filter((item) => item.key !== key));
    setSummaries((current) => {
      const next = { ...current };
      delete next[key];
      return next;
    });
    if (editingKey === key) setEditingKey(null);
    setNotice({ tone: "ok", text: "Libro eliminado." });
  };

  const handleMove = async (index: number, direction: "up" | "down") => {
    const item = items[index];
    if (!item) return;
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= items.length) return;
    if (item.id) {
      const result = await moveBook(item.id, direction);
      if (!result.ok) {
        setNotice({ tone: "error", text: result.message });
        return;
      }
    }
    setItems((current) => {
      const next = [...current];
      const [moved] = next.splice(index, 1);
      if (moved) next.splice(target, 0, moved);
      return next;
    });
  };

  const selected = items.find((item) => item.key === editingKey) ?? null;

  if (selected) {
    const index = items.indexOf(selected);
    return (
      <>
        <button
          type="button"
          className="pnl-dash__back"
          onClick={() => setEditingKey(null)}
        >
          <span aria-hidden>←</span> Volver a libros
        </button>

        {notice ? (
          <p className={`pnl-notice pnl-notice--${notice.tone}`} role="status">
            {notice.text}
          </p>
        ) : null}

        <BookCard
          key={selected.key}
          item={selected}
          index={index}
          total={items.length}
          onSaved={(id, hasImage, slug, info) =>
            handleSaved(selected.key, id, hasImage, slug, info)
          }
          onRemoved={() => handleRemove(selected.key, selected.id)}
          onMove={(direction) => handleMove(index, direction)}
        />
      </>
    );
  }

  return (
    <>
      <div className="pnl-section__head">
        <p className="pnl-kicker">04 / Contenido</p>
        <h2>Libros</h2>
        <p className="pnl-lead">
          Elige un libro para editar su portada, ficha, slides y oferta final.
          Portada {bookCoverRatio} · {bookCoverSize}.
        </p>
      </div>

      <BookNotesEditor initial={notes} />

      {notice ? (
        <p className={`pnl-notice pnl-notice--${notice.tone}`} role="status">
          {notice.text}
        </p>
      ) : null}

      <div className="pnl-books__grid">
        {items.map((item) => {
          const info = summaryOf(item, summaries[item.key]);
          return (
            <button
              type="button"
              key={item.key}
              className="pnl-books__summary"
              onClick={() => setEditingKey(item.key)}
            >
              <span className="pnl-books__summary-media">
                {info.cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={info.cover} alt="" loading="lazy" decoding="async" />
                ) : (
                  <span className="pnl-news__empty">Sin portada</span>
                )}
              </span>
              <span className="pnl-books__summary-body">
                <span className="pnl-books__summary-title">
                  {info.title || "Libro sin título"}
                </span>
                {info.slug ? (
                  <span className="pnl-books__summary-slug">
                    {bookPath(info.slug)}
                  </span>
                ) : null}
                <span className="pnl-books__summary-meta">
                  <span>
                    {info.topicsCount}{" "}
                    {info.topicsCount === 1 ? "tema" : "temas"}
                  </span>
                  {info.priceArs || info.priceUsd ? (
                    <span>
                      {[info.priceArs, info.priceUsd]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  ) : null}
                </span>
                <span className="pnl-books__summary-cta">
                  Editar <span aria-hidden>→</span>
                </span>
              </span>
            </button>
          );
        })}

        <button
          type="button"
          className="pnl-books__summary pnl-books__summary--add"
          onClick={openAdd}
          disabled={items.length >= bookMax}
        >
          <span className="pnl-books__add-plus" aria-hidden>
            +
          </span>
          <span className="pnl-books__summary-title">Añadir libro</span>
          <span className="pnl-books__summary-slug">
            Completa la ficha y guarda
          </span>
        </button>
      </div>

      {adding && draft ? (
        <div
          className="pnl-modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Añadir libro"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeAdd();
          }}
        >
          <div className="pnl-modal">
            <div className="pnl-modal__head">
              <p className="pnl-kicker">Nuevo libro</p>
              <button
                type="button"
                className="pnl-btn pnl-btn--ghost pnl-btn--small"
                onClick={closeAdd}
              >
                Cancelar
              </button>
            </div>

            <BookCard
              item={draft}
              index={items.length}
              total={items.length + 1}
              onSaved={handleAddSaved}
              onRemoved={async () => closeAdd()}
              onMove={async () => {}}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}
