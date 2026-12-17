"use client";

import { useId, useRef, useState } from "react";
import {
  newsBannerHrefMax,
  newsBannerImageUrlMax,
  newsBannerMax,
  newsBannerRatio,
  newsBannerRecommendedSize,
  newsBannerSubtitleMax,
  newsBannerTitleMax,
  normalizeNewsImageUrl,
  type NewsBannerRecord,
} from "@/content/news-banners";
import { deleteNewsBanner, moveNewsBanner, saveNewsBanner } from "./actions";

type Notice = { tone: "ok" | "error"; text: string } | null;

type Item = NewsBannerRecord & { key: string };

function toItem(banner: NewsBannerRecord): Item {
  return { ...banner, key: `banner-${banner.id}` };
}

function NewsCard({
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
    imageUrl: string,
  ) => void;
  onRemoved: () => Promise<void>;
  onMove: (direction: "up" | "down") => Promise<void>;
}) {
  const fileId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(item.title);
  const [subtitle, setSubtitle] = useState(item.subtitle);
  const [href, setHref] = useState(item.href);
  const [imageUrl, setImageUrl] = useState(item.imageUrl);
  const [hasImage, setHasImage] = useState(item.hasImage);
  const [version, setVersion] = useState(item.updatedAt);
  const [preview, setPreview] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [moving, setMoving] = useState(false);

  const validUrl = normalizeNewsImageUrl(imageUrl);
  const src = preview
    ? preview
    : validUrl
      ? validUrl
      : item.id && hasImage
        ? `/api/news-banner/${item.id}?v=${encodeURIComponent(version)}`
        : "";

  const onSave = async (formData: FormData) => {
    setSaving(true);
    setNotice(null);
    const result = await saveNewsBanner(formData);
    setSaving(false);
    if (result.ok) {
      const fileField = formData.get("file");
      const uploaded = fileField instanceof File && fileField.size > 0;
      const url = normalizeNewsImageUrl(String(formData.get("imageUrl") ?? ""));
      const savedUrl = result.imageUrl ?? "";
      const nextHasImage = !uploaded && !url && !savedUrl && hasImage;
      const nextUrl = url || savedUrl;
      setHasImage(nextHasImage);
      if (uploaded) {
        setImageUrl(savedUrl);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
      setVersion(String(Date.now()));
      setPreview(null);
      onSaved(result.id, nextHasImage, nextUrl);
      setNotice({ tone: "ok", text: "Banner guardado." });
    } else {
      setNotice({ tone: "error", text: result.message });
    }
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setNotice({ tone: "error", text: "La imagen supera 8 MB." });
      return;
    }
    setPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
    setNotice(null);
  };

  const clearFile = () => {
    setPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
    setNotice(null);
  };

  const onRemove = async () => {
    if (!window.confirm("¿Quitar este banner? Esta acción no se puede deshacer.")) {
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
    <article className="pnl-news__card">
      <div className="pnl-news__media">
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" />
        ) : (
          <span className="pnl-news__empty">Sin imagen</span>
        )}
        {title || subtitle ? (
          <span className="pnl-news__caption" aria-hidden="true">
            {title ? (
              <span className="pnl-news__caption-title">{title}</span>
            ) : null}
            {subtitle ? (
              <span className="pnl-news__caption-sub">{subtitle}</span>
            ) : null}
          </span>
        ) : null}
      </div>

      <div className="pnl-news__body">
        <div className="pnl-news__head">
          <p className="pnl-news__num">Banner {index + 1}</p>
          <div className="pnl-news__tools">
            <button
              type="button"
              className="pnl-btn pnl-btn--ghost pnl-btn--small pnl-news__tool"
              onClick={() => onNudge("up")}
              disabled={index === 0 || moving}
              aria-label="Subir banner"
            >
              ↑
            </button>
            <button
              type="button"
              className="pnl-btn pnl-btn--ghost pnl-btn--small pnl-news__tool"
              onClick={() => onNudge("down")}
              disabled={index === total - 1 || moving}
              aria-label="Bajar banner"
            >
              ↓
            </button>
          </div>
        </div>

        <form action={onSave} className="pnl-news__form">
          <input type="hidden" name="id" value={item.id || ""} />

          <label className="pnl-field">
            <span>Título</span>
            <input
              name="title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={newsBannerTitleMax}
              placeholder="Ej. Nueva colección"
            />
          </label>

          <label className="pnl-field">
            <span>Subtítulo</span>
            <input
              name="subtitle"
              value={subtitle}
              onChange={(event) => setSubtitle(event.target.value)}
              maxLength={newsBannerSubtitleMax}
              placeholder="Ej. Ya disponible en la tienda"
            />
          </label>

          <label className="pnl-field">
            <span>Enlace</span>
            <input
              name="href"
              value={href}
              onChange={(event) => setHref(event.target.value)}
              maxLength={newsBannerHrefMax}
              placeholder="/portafolio o https://…"
              spellCheck={false}
            />
          </label>

          {preview ? (
            <p className="pnl-hint">
              Usando el archivo elegido. La URL de imagen está oculta mientras
              haya un archivo local. Proporción {newsBannerRatio} ·{" "}
              {newsBannerRecommendedSize} recomendado.
            </p>
          ) : (
            <>
              <label className="pnl-field">
                <span>Imagen por URL</span>
                <input
                  name="imageUrl"
                  value={imageUrl}
                  onChange={(event) => setImageUrl(event.target.value)}
                  maxLength={newsBannerImageUrlMax}
                  placeholder="https://… o /media/…"
                  spellCheck={false}
                />
              </label>

              <p className="pnl-hint">
                Si subes un archivo, sustituye a la URL. Proporción{" "}
                {newsBannerRatio} · {newsBannerRecommendedSize} recomendado.
              </p>
            </>
          )}

          <label className="pnl-file" htmlFor={fileId}>
            <span>{hasImage || preview || validUrl ? "Cambiar imagen" : "Añadir imagen"}</span>
            <input
              ref={fileInputRef}
              id={fileId}
              name="file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => onFile(event.target.files?.[0])}
            />
          </label>

          {preview ? (
            <button
              type="button"
              className="pnl-btn pnl-btn--ghost pnl-btn--small"
              onClick={clearFile}
            >
              Quitar archivo y usar URL
            </button>
          ) : null}

          <div className="pnl-news__actions">
            <button
              className="pnl-btn pnl-btn--solid pnl-btn--small"
              type="submit"
              disabled={saving}
            >
              {saving ? "Guardando…" : "Guardar"}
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
    </article>
  );
}

export function PanelNews({ initial }: { initial: NewsBannerRecord[] }) {
  const counter = useRef(0);
  const [items, setItems] = useState<Item[]>(() => initial.map(toItem));
  const [notice, setNotice] = useState<Notice>(null);

  const addBanner = () => {
    if (items.length >= newsBannerMax) {
      setNotice({
        tone: "error",
        text: `Máximo ${newsBannerMax} banners. Quita uno para añadir otro.`,
      });
      return;
    }
    counter.current += 1;
    setItems((current) => [
      ...current,
      {
        key: `new-${counter.current}`,
        id: 0,
        title: "",
        subtitle: "",
        href: "",
        imageUrl: "",
        hasImage: false,
        updatedAt: "",
      },
    ]);
    setNotice(null);
  };

  const handleSaved = (
    key: string,
    id: number,
    hasImage: boolean,
    imageUrl: string,
  ) => {
    setItems((current) =>
      current.map((item) =>
        item.key === key ? { ...item, id, hasImage, imageUrl } : item,
      ),
    );
  };

  const handleRemove = async (key: string, id: number) => {
    if (id) {
      const result = await deleteNewsBanner(id);
      if (!result.ok) {
        setNotice({ tone: "error", text: result.message });
        return;
      }
    }
    setItems((current) => current.filter((item) => item.key !== key));
    setNotice({ tone: "ok", text: "Banner eliminado." });
  };

  const handleMove = async (index: number, direction: "up" | "down") => {
    const item = items[index];
    if (!item) return;
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= items.length) return;
    if (item.id) {
      const result = await moveNewsBanner(item.id, direction);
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

  return (
    <>
      <div className="pnl-section__head">
        <p className="pnl-kicker">02 / Contenido</p>
        <h2>Novedades</h2>
        <p className="pnl-lead">
          Los banners de la sección NOVEDADES. Proporción {newsBannerRatio} ·{" "}
          {newsBannerRecommendedSize} recomendado. Puedes subir un archivo o
          pegar una URL (externa o del propio proyecto con <code>/media/…</code>).
          Si subes un archivo, sustituye a la URL.
        </p>
      </div>

      <div className="pnl-news__bar">
        <button
          type="button"
          className="pnl-btn pnl-btn--solid"
          onClick={addBanner}
        >
          Añadir banner
        </button>
        <p className="pnl-hint">
          {items.length} {items.length === 1 ? "banner" : "banners"} · el orden
          se guarda al mover.
        </p>
      </div>

      {notice ? (
        <p className={`pnl-notice pnl-notice--${notice.tone}`} role="status">
          {notice.text}
        </p>
      ) : null}

      {items.length === 0 ? (
        <p className="pnl-hint">
          No hay banners guardados todavía: al cargar se crean los tres de
          serie con las imágenes actuales del proyecto.
        </p>
      ) : (
        <div className="pnl-news__list">
          {items.map((item, index) => (
            <NewsCard
              key={item.key}
              item={item}
              index={index}
              total={items.length}
              onSaved={(id, hasImage, imageUrl) =>
                handleSaved(item.key, id, hasImage, imageUrl)
              }
              onRemoved={() => handleRemove(item.key, item.id)}
              onMove={(direction) => handleMove(index, direction)}
            />
          ))}
        </div>
      )}
    </>
  );
}
