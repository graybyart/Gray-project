"use client";

import { useId, useRef, useState } from "react";
import {
  emptyPromotion,
  promotionDescriptionMax,
  promotionImageUrl,
  promotionMax,
  promotionTitleMax,
  type PromotionRecord,
} from "@/content/promotion";
import { celebrate } from "@/lib/celebrate";
import { deletePromotion, removePromotionImage, savePromotion } from "./actions";

type Notice = { tone: "ok" | "error"; text: string } | null;

type Item = PromotionRecord & { key: string };

function toItem(promo: PromotionRecord): Item {
  return { ...promo, key: `promo-${promo.id}` };
}

function itemImage(item: Item, version: string): string {
  const url = promotionImageUrl(item.imageUrl);
  if (url) return url;
  if (item.id && item.hasImage) {
    return `/api/promotion/image/${item.id}?v=${encodeURIComponent(version)}`;
  }
  return "";
}

function PromoEditor({
  item,
  onSaved,
  onRemoved,
  onBack,
}: {
  item: Item;
  onSaved: (patch: Partial<PromotionRecord> & { id: number }) => void;
  onRemoved: () => void;
  onBack: () => void;
}) {
  const fileId = useId();
  const fileInput = useRef<HTMLInputElement>(null);

  const [enabled, setEnabled] = useState(item.enabled);
  const [fireConfetti, setFireConfetti] = useState(item.confetti);
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description);
  const [imageUrl, setImageUrl] = useState(item.imageUrl);
  const [hasImage, setHasImage] = useState(item.hasImage);
  const [version, setVersion] = useState(item.updatedAt);
  const [preview, setPreview] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);

  const validUrl = promotionImageUrl(imageUrl);
  const src = preview
    ? preview
    : validUrl
      ? validUrl
      : hasImage && item.id
        ? `/api/promotion/image/${item.id}?v=${encodeURIComponent(version)}`
        : "";

  const onSave = async (formData: FormData) => {
    setSaving(true);
    setNotice(null);
    formData.set("id", item.id ? String(item.id) : "");
    /* React 19 resetea el formulario tras la action; el estado de los toggles
       se manda explícitamente para no depender del DOM reseteado. */
    formData.set("enabled", enabled ? "on" : "");
    formData.set("confetti", fireConfetti ? "on" : "");
    formData.set("title", title);
    formData.set("description", description);
    formData.set("imageUrl", imageUrl);
    const result = await savePromotion(formData);
    setSaving(false);
    if (result.ok) {
      const field = formData.get("file");
      const uploaded = field instanceof File && field.size > 0;
      const savedUrl = result.imageUrl ?? "";
      let nextImageUrl = uploaded ? "" : imageUrl;
      let nextHasImage = uploaded || hasImage;
      if (uploaded) {
        setPreview(null);
        if (savedUrl) {
          setImageUrl(savedUrl);
          setHasImage(false);
          nextImageUrl = savedUrl;
          nextHasImage = false;
        } else {
          setImageUrl("");
          setHasImage(true);
          nextImageUrl = "";
          nextHasImage = true;
        }
        if (fileInput.current) fileInput.current.value = "";
      } else if (savedUrl && !imageUrl) {
        nextImageUrl = savedUrl;
        nextHasImage = false;
      }
      setVersion(String(Date.now()));
      onSaved({
        id: result.id,
        enabled,
        confetti: fireConfetti,
        title,
        description,
        imageUrl: nextImageUrl,
        hasImage: nextHasImage,
        updatedAt: String(Date.now()),
      });
      setNotice({ tone: "ok", text: "Promoción guardada." });
      void celebrate();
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
    if (fileInput.current) fileInput.current.value = "";
  };

  const onRemoveImage = async () => {
    if (!item.id) return;
    if (!window.confirm("¿Quitar la imagen guardada de esta promoción?")) return;
    setRemoving(true);
    setNotice(null);
    const result = await removePromotionImage(item.id);
    setRemoving(false);
    if (result.ok) {
      clearFile();
      setImageUrl("");
      setHasImage(false);
      onSaved({ id: item.id, imageUrl: "", hasImage: false });
      setNotice({ tone: "ok", text: "Imagen eliminada." });
    } else {
      setNotice({ tone: "error", text: result.message });
    }
  };

  const onDelete = async () => {
    if (!item.id) {
      onRemoved();
      return;
    }
    if (
      !window.confirm(
        "¿Eliminar esta promoción? Se borra su imagen, título y descripción.",
      )
    ) {
      return;
    }
    setRemoving(true);
    setNotice(null);
    const result = await deletePromotion(item.id);
    setRemoving(false);
    if (result.ok) {
      onRemoved();
    } else {
      setNotice({ tone: "error", text: result.message });
    }
  };

  return (
    <>
      <div className="pnl-section__head">
        <p className="pnl-kicker">05 / Contenido</p>
        <h2>{item.id ? "Editar promoción" : "Nueva promoción"}</h2>
        <p className="pnl-lead">
          Aviso que aparece al entrar a la home: fondo negro, imagen centrada,
          título arriba y descripción debajo. Si hay varias activas, se muestra
          una al azar. Puedes activar o desactivar el confeti para esta
          promoción.
        </p>
      </div>

      <button type="button" className="pnl-dash__back" onClick={onBack}>
        <span aria-hidden>←</span> Volver a promociones
      </button>

      <form action={onSave} className="pnl-promo">
        <label className="pnl-promo__toggle">
          <input
            key={`enabled-${version}`}
            type="checkbox"
            name="enabled"
            checked={enabled}
            onChange={(event) => setEnabled(event.target.checked)}
          />
          <span>Mostrar la promoción al entrar</span>
        </label>

        <label className="pnl-promo__toggle">
          <input
            key={`confetti-${version}`}
            type="checkbox"
            name="confetti"
            checked={fireConfetti}
            onChange={(event) => setFireConfetti(event.target.checked)}
          />
          <span>Confeti al mostrarla</span>
        </label>

        <div className="pnl-promo__grid">
          <div className="pnl-promo__fields">
            <label className="pnl-field">
              <span>Título</span>
              <input
                name="title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={promotionTitleMax}
                placeholder="Ej. Nueva colección"
              />
            </label>

            <label className="pnl-field">
              <span>Descripción</span>
              <textarea
                name="description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={promotionDescriptionMax}
                rows={4}
                placeholder="Texto que aparece debajo de la imagen"
                className="pnl-books__textarea"
              />
            </label>

            {preview ? (
              <p className="pnl-hint">
                Usando la imagen elegida. La URL está oculta mientras haya un
                archivo local.
              </p>
            ) : (
              <label className="pnl-field">
                <span>Imagen por URL</span>
                <input
                  name="imageUrl"
                  value={imageUrl}
                  onChange={(event) => setImageUrl(event.target.value)}
                  maxLength={1000}
                  placeholder="https://… o /media/…"
                  spellCheck={false}
                />
              </label>
            )}

            <label className="pnl-file" htmlFor={fileId}>
              <span>
                {hasImage || validUrl || preview
                  ? "Cambiar imagen"
                  : "Añadir imagen"}
              </span>
              <input
                ref={fileInput}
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
                Quitar imagen local
              </button>
            ) : null}

            {hasImage || Boolean(validUrl) ? (
              <button
                type="button"
                className="pnl-btn pnl-btn--ghost pnl-btn--small"
                onClick={onRemoveImage}
                disabled={removing}
              >
                Eliminar imagen guardada
              </button>
            ) : null}

            <div className="pnl-news__actions">
              <button
                className="pnl-btn pnl-btn--solid"
                type="submit"
                disabled={saving || removing}
              >
                {saving ? "Guardando…" : "Guardar"}
              </button>

              <button
                type="button"
                className="pnl-btn pnl-btn--danger"
                onClick={onDelete}
                disabled={saving || removing}
              >
                {removing
                  ? "Eliminando…"
                  : item.id
                    ? "Eliminar promoción"
                    : "Descartar"}
              </button>
            </div>

            {notice ? (
              <p className={`pnl-notice pnl-notice--${notice.tone}`} role="status">
                {notice.text}
              </p>
            ) : null}
          </div>

          <div className="pnl-promo__preview" aria-hidden="true">
            <p className="pnl-promo__preview-label">Vista previa</p>
            <div className="pnl-promo__modal">
              {title ? <p className="pnl-promo__title">{title}</p> : null}
              {src ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={src} alt="" />
              ) : (
                <span className="pnl-promo__empty">Sin imagen</span>
              )}
              {description ? (
                <p className="pnl-promo__desc">{description}</p>
              ) : null}
            </div>
          </div>
        </div>
      </form>
    </>
  );
}

export function PanelPromos({ initial }: { initial: PromotionRecord[] }) {
  const counter = useRef(0);
  const [items, setItems] = useState<Item[]>(() => initial.map(toItem));
  const [editing, setEditing] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const current = items.find((item) => item.key === editing) ?? null;

  const addPromotion = () => {
    if (items.length >= promotionMax) {
      setNotice({
        tone: "error",
        text: `Máximo ${promotionMax} promociones. Elimina una para crear otra.`,
      });
      return;
    }
    counter.current += 1;
    const draft: Item = {
      ...emptyPromotion(),
      enabled: true,
      confetti: true,
      key: `new-${counter.current}`,
    };
    setItems((list) => [...list, draft]);
    setEditing(draft.key);
    setNotice(null);
  };

  const handleSaved = (
    key: string,
    patch: Partial<PromotionRecord> & { id: number },
  ) => {
    setItems((list) =>
      list.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  };

  const handleRemoved = (key: string) => {
    setItems((list) => list.filter((item) => item.key !== key));
    setEditing(null);
    setNotice({ tone: "ok", text: "Promoción eliminada." });
  };

  if (current) {
    return (
      <PromoEditor
        key={current.key}
        item={current}
        onSaved={(patch) => handleSaved(current.key, patch)}
        onRemoved={() => handleRemoved(current.key)}
        onBack={() => {
          setEditing(null);
          setNotice(null);
        }}
      />
    );
  }

  const activeCount = items.filter((item) => item.enabled).length;

  return (
    <>
      <div className="pnl-section__head">
        <p className="pnl-kicker">05 / Contenido</p>
        <h2>Promociones</h2>
        <p className="pnl-lead">
          Cada promoción es una tarjeta: haz clic para editar su contenido.
          Puedes tener varias; las activas se muestran al entrar a la home
          eligiendo una al azar. Cada una lleva su propio confeti.
        </p>
      </div>

      <div className="pnl-promos__bar">
        <button
          type="button"
          className="pnl-btn pnl-btn--solid"
          onClick={addPromotion}
        >
          Nueva promoción
        </button>
        <p className="pnl-hint">
          {items.length} {items.length === 1 ? "promoción" : "promociones"} ·{" "}
          {activeCount} {activeCount === 1 ? "activa" : "activas"}
        </p>
      </div>

      {notice ? (
        <p className={`pnl-notice pnl-notice--${notice.tone}`} role="status">
          {notice.text}
        </p>
      ) : null}

      {items.length === 0 ? (
        <p className="pnl-hint">
          Todavía no hay promociones. Crea la primera con «Nueva promoción».
        </p>
      ) : (
        <div className="pnl-promos__list">
          {items.map((item) => {
            const src = itemImage(item, item.updatedAt);
            return (
              <button
                key={item.key}
                type="button"
                className="pnl-promos__card"
                onClick={() => {
                  setEditing(item.key);
                  setNotice(null);
                }}
              >
                <span className="pnl-promos__media">
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={src} alt="" />
                  ) : (
                    <span className="pnl-promos__empty">Sin imagen</span>
                  )}
                  <span
                    className={`pnl-promos__state${
                      item.enabled ? " is-active" : ""
                    }`}
                  >
                    {item.enabled ? "Activa" : "Desactivada"}
                  </span>
                </span>
                <span className="pnl-promos__body">
                  <span className="pnl-promos__title">
                    {item.title || "Sin título"}
                  </span>
                  <span className="pnl-promos__desc">
                    {item.description || "Sin descripción"}
                  </span>
                  {item.confetti ? (
                    <span className="pnl-promos__flag">✦ Confeti activado</span>
                  ) : null}
                  <span className="pnl-promos__cta" aria-hidden>
                    Editar <span>→</span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
