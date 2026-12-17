"use client";

import { useId, useRef, useState } from "react";
import {
  exclusiveVideoMax,
  exclusiveVideoPosterRatio,
  exclusiveVideoPosterSize,
  exclusiveVideoUploadMb,
  exclusiveVideoUrlMax,
  normalizeMediaUrl,
  type ExclusiveVideoRecord,
} from "@/content/exclusive-videos";
import {
  deleteExclusiveVideo,
  moveExclusiveVideo,
  saveExclusiveVideo,
} from "./actions";

type Notice = { tone: "ok" | "error"; text: string } | null;

type Item = ExclusiveVideoRecord & { key: string };

function toItem(video: ExclusiveVideoRecord): Item {
  return { ...video, key: `video-${video.id}` };
}

function VideoCard({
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
    hasPoster: boolean,
    hasVideoFile: boolean,
    posterUrl: string,
    videoUrl: string,
  ) => void;
  onRemoved: () => Promise<void>;
  onMove: (direction: "up" | "down") => Promise<void>;
}) {
  const posterId = useId();
  const videoId = useId();
  const posterInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  const [posterUrl, setPosterUrl] = useState(item.posterUrl);
  const [videoUrl, setVideoUrl] = useState(item.videoUrl);
  const [hasPoster, setHasPoster] = useState(item.hasPoster);
  const [hasVideoFile, setHasVideoFile] = useState(item.hasVideoFile);
  const [version, setVersion] = useState(item.updatedAt);
  const [posterPreview, setPosterPreview] = useState<string | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [moving, setMoving] = useState(false);

  const validPosterUrl = normalizeMediaUrl(posterUrl);
  const posterSrc = posterPreview
    ? posterPreview
    : validPosterUrl
      ? validPosterUrl
      : item.id && hasPoster
        ? `/api/exclusive-video/poster/${item.id}?v=${encodeURIComponent(version)}`
        : "";

  const videoLabel = videoFile
    ? "Archivo elegido, sin guardar"
    : hasVideoFile
      ? "Vídeo subido"
      : normalizeMediaUrl(videoUrl)
        ? "Vídeo por URL"
        : "Sin vídeo: el play muestra el póster";

  const onSave = async (formData: FormData) => {
    setSaving(true);
    setNotice(null);
    const result = await saveExclusiveVideo(formData);
    setSaving(false);
    if (result.ok) {
      const posterField = formData.get("posterFile");
      const uploadedPoster =
        posterField instanceof File && posterField.size > 0;
      const uploadedVideo = Boolean(videoFile);

      const savedPosterUrl = result.posterUrl ?? "";
      const savedVideoUrl = result.videoUrl ?? "";
      if (uploadedPoster) {
        if (savedPosterUrl) {
          setPosterUrl(savedPosterUrl);
          setHasPoster(false);
        } else {
          setHasPoster(true);
        }
      }
      if (uploadedVideo) {
        if (savedVideoUrl) {
          setVideoUrl(savedVideoUrl);
          setHasVideoFile(false);
        } else {
          setHasVideoFile(true);
        }
        setVideoFile(null);
      }
      if (posterInput.current) posterInput.current.value = "";
      if (videoInput.current) videoInput.current.value = "";
      setVersion(String(Date.now()));
      setPosterPreview(null);
      onSaved(
        result.id,
        uploadedPoster ? !savedPosterUrl : hasPoster,
        uploadedVideo ? !savedVideoUrl : hasVideoFile,
        savedPosterUrl || posterUrl,
        savedVideoUrl || videoUrl,
      );
      setNotice({ tone: "ok", text: "Vídeo guardado." });
    } else {
      setNotice({ tone: "error", text: result.message });
    }
  };

  const onPosterFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setNotice({ tone: "error", text: "El póster supera 8 MB." });
      return;
    }
    setPosterPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
    setNotice(null);
  };

  const clearPosterFile = () => {
    setPosterPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });
    if (posterInput.current) posterInput.current.value = "";
    setNotice(null);
  };

  const onVideoFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > exclusiveVideoUploadMb * 1024 * 1024) {
      setNotice({
        tone: "error",
        text: `El vídeo supera ${exclusiveVideoUploadMb} MB. Súbelo a YouTube y pega la URL.`,
      });
      return;
    }
    setVideoFile(file);
    setNotice(null);
  };

  const clearVideoFile = () => {
    setVideoFile(null);
    if (videoInput.current) videoInput.current.value = "";
    setNotice(null);
  };

  const onRemove = async () => {
    if (!window.confirm("¿Quitar este vídeo? Esta acción no se puede deshacer.")) {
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
    <article className="pnl-videos__card">
      <div className="pnl-videos__media">
        {posterSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={posterSrc} alt="" />
        ) : (
          <span className="pnl-news__empty">Sin póster</span>
        )}
        <span className="pnl-videos__play" aria-hidden="true">
          <svg viewBox="0 0 57 57" aria-hidden="true">
            <circle cx="28.5" cy="28.5" r="28.5" fill="currentColor" />
            <path d="M21 39.34V18.06L39.43 28.7Z" fill="var(--canvas)" />
          </svg>
        </span>
      </div>

      <div className="pnl-news__body">
        <div className="pnl-news__head">
          <p className="pnl-news__num">Vídeo {index + 1}</p>
          <div className="pnl-news__tools">
            <button
              type="button"
              className="pnl-btn pnl-btn--ghost pnl-btn--small pnl-news__tool"
              onClick={() => onNudge("up")}
              disabled={index === 0 || moving}
              aria-label="Subir vídeo"
            >
              ↑
            </button>
            <button
              type="button"
              className="pnl-btn pnl-btn--ghost pnl-btn--small pnl-news__tool"
              onClick={() => onNudge("down")}
              disabled={index === total - 1 || moving}
              aria-label="Bajar vídeo"
            >
              ↓
            </button>
          </div>
        </div>

        <form action={onSave} className="pnl-news__form">
          <input type="hidden" name="id" value={item.id || ""} />

          {posterPreview ? (
            <p className="pnl-hint">
              Usando el póster elegido. La URL está oculta mientras haya un
              archivo local.
            </p>
          ) : (
            <label className="pnl-field">
              <span>Póster por URL</span>
              <input
                name="posterUrl"
                value={posterUrl}
                onChange={(event) => setPosterUrl(event.target.value)}
                maxLength={exclusiveVideoUrlMax}
                placeholder="https://… o /media/…"
                spellCheck={false}
              />
            </label>
          )}

          <label className="pnl-file" htmlFor={posterId}>
            <span>
              {hasPoster || validPosterUrl || posterPreview
                ? "Cambiar póster"
                : "Añadir póster"}
            </span>
            <input
              ref={posterInput}
              id={posterId}
              name="posterFile"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => onPosterFile(event.target.files?.[0])}
            />
          </label>

          {posterPreview ? (
            <button
              type="button"
              className="pnl-btn pnl-btn--ghost pnl-btn--small"
              onClick={clearPosterFile}
            >
              Quitar póster local
            </button>
          ) : null}

          {videoFile ? (
            <p className="pnl-hint">
              Usando el vídeo elegido. La URL está oculta mientras haya un
              archivo local.
            </p>
          ) : (
            <label className="pnl-field">
              <span>Vídeo por URL</span>
              <input
                name="videoUrl"
                value={videoUrl}
                onChange={(event) => setVideoUrl(event.target.value)}
                maxLength={exclusiveVideoUrlMax}
                placeholder="https://youtu.be/…, https://tiktok.com/… o https://…/clip.mp4"
                spellCheck={false}
              />
            </label>
          )}

          <label className="pnl-file" htmlFor={videoId}>
            <span>{hasVideoFile || videoFile ? "Cambiar vídeo" : "Subir vídeo"}</span>
            <input
              ref={videoInput}
              id={videoId}
              name="videoFile"
              type="file"
              accept="video/mp4,video/webm"
              onChange={(event) => onVideoFile(event.target.files?.[0])}
            />
          </label>

          {videoFile ? (
            <button
              type="button"
              className="pnl-btn pnl-btn--ghost pnl-btn--small"
              onClick={clearVideoFile}
            >
              Quitar vídeo local
            </button>
          ) : null}

          <p className="pnl-hint">
            {videoLabel}. Póster {exclusiveVideoPosterRatio} ·{" "}
            {exclusiveVideoPosterSize} recomendado. Vídeo MP4/WebM hasta{" "}
            {exclusiveVideoUploadMb} MB; para más peso, usa una URL de YouTube o TikTok.
          </p>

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

export function PanelVideos({ initial }: { initial: ExclusiveVideoRecord[] }) {
  const counter = useRef(0);
  const [items, setItems] = useState<Item[]>(() => initial.map(toItem));
  const [notice, setNotice] = useState<Notice>(null);

  const addVideo = () => {
    if (items.length >= exclusiveVideoMax) {
      setNotice({
        tone: "error",
        text: `Máximo ${exclusiveVideoMax} vídeos. Quita uno para añadir otro.`,
      });
      return;
    }
    counter.current += 1;
    setItems((current) => [
      ...current,
      {
        key: `new-${counter.current}`,
        id: 0,
        posterUrl: "",
        hasPoster: false,
        videoUrl: "",
        hasVideoFile: false,
        updatedAt: "",
      },
    ]);
    setNotice(null);
  };

  const handleSaved = (
    key: string,
    id: number,
    hasPoster: boolean,
    hasVideoFile: boolean,
    posterUrl: string,
    videoUrl: string,
  ) => {
    setItems((current) =>
      current.map((item) =>
        item.key === key
          ? { ...item, id, hasPoster, hasVideoFile, posterUrl, videoUrl }
          : item,
      ),
    );
  };

  const handleRemove = async (key: string, id: number) => {
    if (id) {
      const result = await deleteExclusiveVideo(id);
      if (!result.ok) {
        setNotice({ tone: "error", text: result.message });
        return;
      }
    }
    setItems((current) => current.filter((item) => item.key !== key));
    setNotice({ tone: "ok", text: "Vídeo eliminado." });
  };

  const handleMove = async (index: number, direction: "up" | "down") => {
    const item = items[index];
    if (!item) return;
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= items.length) return;
    if (item.id) {
      const result = await moveExclusiveVideo(item.id, direction);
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
        <p className="pnl-kicker">03 / Contenido</p>
        <h2>Videos exclusivos</h2>
        <p className="pnl-lead">
          El carrusel vertical de VIDEOS EXCLUSIVOS. Póster {exclusiveVideoPosterRatio}{" "}
          · {exclusiveVideoPosterSize} recomendado. Cada tarjeta puede tener un
          vídeo subido (MP4/WebM hasta {exclusiveVideoUploadMb} MB) o una URL
          (YouTube, TikTok o archivo externo). Sin vídeo, el play muestra el
          póster.
        </p>
      </div>

      <div className="pnl-news__bar">
        <button type="button" className="pnl-btn pnl-btn--solid" onClick={addVideo}>
          Añadir vídeo
        </button>
        <p className="pnl-hint">
          {items.length} {items.length === 1 ? "vídeo" : "vídeos"} · el orden se
          guarda al mover.
        </p>
      </div>

      {notice ? (
        <p className={`pnl-notice pnl-notice--${notice.tone}`} role="status">
          {notice.text}
        </p>
      ) : null}

      {items.length === 0 ? (
        <p className="pnl-hint">
          No hay vídeos guardados: al cargar se crean los tres pósters actuales
          del proyecto.
        </p>
      ) : (
        <div className="pnl-videos__list">
          {items.map((item, index) => (
            <VideoCard
              key={item.key}
              item={item}
              index={index}
              total={items.length}
              onSaved={(id, hasPoster, hasVideoFile, posterUrl, videoUrl) =>
                handleSaved(
                  item.key,
                  id,
                  hasPoster,
                  hasVideoFile,
                  posterUrl,
                  videoUrl,
                )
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
