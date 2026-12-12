"use client";

import { useId, useRef, useState } from "react";
import { parseYoutubeVideoId } from "@/lib/youtube";
import type { NewsBannerRecord } from "@/content/news-banners";
import type { ExclusiveVideoRecord } from "@/content/exclusive-videos";
import type { BookRecord } from "@/content/books";
import type { PromotionRecord } from "@/content/promotion";
import type { ResourceRecord } from "@/content/resources";
import type {
  SiteMediaVersions,
  SiteSettings,
} from "@/content/site-settings";
import { PanelNews } from "./panel-news";
import { PanelVideos } from "./panel-videos";
import { PanelBooks } from "./panel-books";
import { PanelPromos } from "./panel-promos";
import { PanelResources } from "./panel-resources";
import { PanelShop } from "./panel-shop";
import { PanelSettings } from "./panel-settings";
import {
  DEFAULT_HERO_YOUTUBE_ID,
  homeHeroMediaLabels,
  type HomeHeroMediaSlot,
} from "@/content/home-hero";
import {
  removeHeroVideo,
  saveHeroBannerLink,
  saveHeroMedia,
  saveHeroYoutube,
} from "./actions";

const SLIDES: HomeHeroMediaSlot[] = ["slide-1", "slide-2", "slide-3"];

type Notice = { tone: "ok" | "error"; text: string } | null;

function MediaCard({
  slot,
  revision,
  variant,
  note,
  href,
}: {
  slot: HomeHeroMediaSlot;
  revision: string;
  variant?: "banner";
  note?: string;
  href?: string;
}) {
  const inputId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [version, setVersion] = useState(revision);
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, setPending] = useState(false);
  const [savingLink, setSavingLink] = useState(false);
  const src = `/api/home-hero/${slot}?v=${encodeURIComponent(version)}`;

  const onSave = async (formData: FormData) => {
    setPending(true);
    setNotice(null);
    const result = await saveHeroMedia(formData);
    setPending(false);
    if (result.ok) {
      setVersion(String(Date.now()));
      setNotice({ tone: "ok", text: "Guardado." });
      if (fileRef.current) fileRef.current.value = "";
    } else {
      setNotice({ tone: "error", text: result.message });
    }
  };

  const onSaveLink = async (formData: FormData) => {
    setSavingLink(true);
    setNotice(null);
    const result = await saveHeroBannerLink(formData);
    setSavingLink(false);
    setNotice(
      result.ok
        ? { tone: "ok", text: "Enlace guardado." }
        : { tone: "error", text: result.message },
    );
  };

  return (
    <article
      className={`pnl-card${variant === "banner" ? " pnl-card--banner" : ""}`}
    >
      <div className="pnl-card__media">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" />
      </div>

      <div className="pnl-card__body">
        <h3>{homeHeroMediaLabels[slot]}</h3>
        {note ? <p className="pnl-hint">{note}</p> : null}

        <form action={onSave} className="pnl-card__form">
          <input type="hidden" name="slot" value={slot} />
          <label className="pnl-file" htmlFor={inputId}>
            <span>Cambiar imagen</span>
            <input
              id={inputId}
              ref={fileRef}
              name="file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              required
            />
          </label>
          <button
            className="pnl-btn pnl-btn--solid"
            type="submit"
            disabled={pending}
          >
            {pending ? "Guardando…" : "Guardar"}
          </button>
        </form>

        {slot === "banner-1" ? (
          <form action={onSaveLink} className="pnl-card__form">
            <label className="pnl-field">
              <span>Enlace al hacer clic</span>
              <input
                name="href"
                defaultValue={href ?? ""}
                placeholder="https://… o /ruta"
                spellCheck={false}
              />
            </label>
            <p className="pnl-hint">
              Si lo dejás vacío, el banner abre la imagen en grande. Los enlaces
              externos se abren en una pestaña nueva.
            </p>
            <button
              className="pnl-btn pnl-btn--solid"
              type="submit"
              disabled={savingLink}
            >
              {savingLink ? "Guardando…" : "Guardar enlace"}
            </button>
          </form>
        ) : null}

        {notice ? (
          <p
            className={`pnl-notice pnl-notice--${notice.tone}`}
            role="status"
          >
            {notice.text}
          </p>
        ) : null}
      </div>
    </article>
  );
}

function VideoCard({
  revision,
  hasVideoFile,
  youtubeUrl,
}: {
  revision: string;
  hasVideoFile: boolean;
  youtubeUrl: string;
}) {
  const fileInputId = useId();
  const youtubeInputId = useId();
  const videoFileRef = useRef<HTMLInputElement>(null);
  const [hasVideo, setHasVideo] = useState(hasVideoFile);
  const [youtube, setYoutube] = useState(
    youtubeUrl || `https://youtu.be/${DEFAULT_HERO_YOUTUBE_ID}`,
  );
  const [version, setVersion] = useState(revision);
  const [notice, setNotice] = useState<Notice>(null);
  const [pendingFile, setPendingFile] = useState(false);
  const [pendingYoutube, setPendingYoutube] = useState(false);
  const [pendingRemove, setPendingRemove] = useState(false);

  const src = `/api/home-hero/video?v=${encodeURIComponent(version)}`;
  const customYoutubeId = parseYoutubeVideoId(youtube);
  const savedYoutubeId = parseYoutubeVideoId(youtubeUrl);
  const youtubeId = customYoutubeId ?? DEFAULT_HERO_YOUTUBE_ID;
  const activeLabel = hasVideo
    ? "Ahora se ve: archivo subido"
    : savedYoutubeId
      ? "Ahora se ve: YouTube personalizado"
      : "Ahora se ve: YouTube por defecto";

  const onSaveFile = async (formData: FormData) => {
    setPendingFile(true);
    setNotice(null);
    const result = await saveHeroMedia(formData);
    setPendingFile(false);
    if (result.ok) {
      setHasVideo(true);
      setVersion(String(Date.now()));
      setNotice({ tone: "ok", text: "Vídeo guardado." });
      if (videoFileRef.current) videoFileRef.current.value = "";
    } else {
      setNotice({ tone: "error", text: result.message });
    }
  };

  const onSaveYoutube = async (formData: FormData) => {
    setPendingYoutube(true);
    setNotice(null);
    const result = await saveHeroYoutube(formData);
    setPendingYoutube(false);
    if (result.ok) {
      setNotice({ tone: "ok", text: "YouTube actualizado." });
    } else {
      setNotice({ tone: "error", text: result.message });
    }
  };

  const onRemove = async () => {
    setPendingRemove(true);
    setNotice(null);
    const result = await removeHeroVideo();
    setPendingRemove(false);
    if (result.ok) {
      setHasVideo(false);
      setNotice({ tone: "ok", text: "Vídeo subido eliminado." });
    } else {
      setNotice({ tone: "error", text: result.message });
    }
  };

  return (
    <article className="pnl-video pnl-video--single">
      <div className="pnl-video__preview">
        {hasVideo ? (
          <video
            key={src}
            src={src}
            muted
            loop
            autoPlay
            playsInline
            controls={false}
          />
        ) : (
          <iframe
            key={youtubeId}
            src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&mute=1&playsinline=1&rel=0`}
            title="Vídeo actual del hero"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        )}
      </div>

      <div className="pnl-video__body">
        <div className="pnl-video__head">
          <div>
            <h3>Vídeo del hero</h3>
            <p className="pnl-hint">{activeLabel}</p>
          </div>
          {hasVideo ? (
            <button
              type="button"
              className="pnl-btn pnl-btn--ghost pnl-btn--small"
              onClick={onRemove}
              disabled={pendingRemove}
            >
              {pendingRemove ? "Quitando…" : "Quitar archivo"}
            </button>
          ) : null}
        </div>

        <p className="pnl-hint">
          El archivo subido tiene prioridad sobre el link de YouTube. Formatos:
          MP4 o WebM, hasta 10 MB.
        </p>

        <div className="pnl-video__forms">
          <form action={onSaveFile} className="pnl-video__form">
            <input type="hidden" name="slot" value="video" />
            <label className="pnl-file" htmlFor={fileInputId}>
              <span>Subir vídeo</span>
              <input
                id={fileInputId}
                ref={videoFileRef}
                name="file"
                type="file"
                accept="video/mp4,video/webm"
                required
              />
            </label>
            <button
              className="pnl-btn pnl-btn--solid"
              type="submit"
              disabled={pendingFile}
            >
              {pendingFile ? "Guardando…" : "Guardar archivo"}
            </button>
          </form>

          <form action={onSaveYoutube} className="pnl-video__form">
            <label className="pnl-field" htmlFor={youtubeInputId}>
              <span>Link de YouTube</span>
              <input
                id={youtubeInputId}
                name="youtube"
                type="text"
                value={youtube}
                onChange={(event) => setYoutube(event.target.value)}
                placeholder="https://youtu.be/…"
                spellCheck={false}
              />
            </label>
            <button
              className="pnl-btn pnl-btn--solid"
              type="submit"
              disabled={pendingYoutube}
            >
              {pendingYoutube ? "Guardando…" : "Guardar YouTube"}
            </button>
          </form>
        </div>

        {notice ? (
          <p
            className={`pnl-notice pnl-notice--${notice.tone}`}
            role="status"
          >
            {notice.text}
          </p>
        ) : null}
      </div>
    </article>
  );
}

type PanelView =
  | "menu"
  | "portada"
  | "novedades"
  | "videos"
  | "libros"
  | "promos"
  | "recursos"
  | "boton"
  | "config";

export function PanelHome({
  revision,
  youtubeUrl,
  bannerHref,
  hasVideoFile,
  news,
  videos,
  books,
  promos,
  resources,
  resourcesReady,
  settings,
  mediaVersions,
  settingsReady,
  mediaReady,
}: {
  revision: string;
  youtubeUrl: string;
  bannerHref: string;
  hasVideoFile: boolean;
  news: NewsBannerRecord[];
  videos: ExclusiveVideoRecord[];
  books: BookRecord[];
  promos: PromotionRecord[];
  resources: ResourceRecord[];
  resourcesReady: boolean;
  settings: SiteSettings;
  mediaVersions: SiteMediaVersions;
  settingsReady: boolean;
  mediaReady: boolean;
}) {
  const [view, setView] = useState<PanelView>("menu");

  const sections: {
    id: Exclude<PanelView, "menu">;
    tag: string;
    title: string;
    text: string;
    count: string;
  }[] = [
    {
      id: "portada",
      tag: "01",
      title: "Portada",
      text: "Imágenes del hero, banner bajo Libros y vídeo de la primera pantalla.",
      count: "Imágenes + vídeo",
    },
    {
      id: "novedades",
      tag: "02",
      title: "Novedades",
      text: "Banners con imagen, título, subtítulo, enlace y orden.",
      count: `${news.length} ${news.length === 1 ? "banner" : "banners"}`,
    },
    {
      id: "videos",
      tag: "03",
      title: "Videos exclusivos",
      text: "Pósters, las dos piezas destacadas y el carrusel de vídeos.",
      count: `${videos.length} ${videos.length === 1 ? "vídeo" : "vídeos"}`,
    },
    {
      id: "libros",
      tag: "04",
      title: "Libros",
      text: "Portadas, fichas, slides 1 y 2, temas y oferta final.",
      count: `${books.length} ${books.length === 1 ? "libro" : "libros"}`,
    },
    {
      id: "promos",
      tag: "05",
      title: "Promociones",
      text: "Avisos de entrada con imagen, título y descripción. Si hay varias activas, se elige una al azar.",
      count: (() => {
        const active = promos.filter((promo) => promo.enabled).length;
        if (promos.length === 0) return "Sin promociones";
        return `${active} de ${promos.length} ${promos.length === 1 ? "activa" : "activas"}`;
      })(),
    },
    {
      id: "recursos",
      tag: "06",
      title: "Recursos",
      text: "Artículos públicos con portada, texto enriquecido, imágenes y PDFs descargables.",
      count: (() => {
        if (resources.length === 0) return "Sin recursos";
        const live = resources.filter((item) => item.published).length;
        return `${live} de ${resources.length} ${resources.length === 1 ? "publicado" : "publicados"}`;
      })(),
    },
    {
      id: "boton",
      tag: "07",
      title: "Botón de compra",
      text: "El texto que cierra la oferta en la ficha, en español e inglés.",
      count: "ES / EN",
    },
    {
      id: "config",
      tag: "08",
      title: "Configuraciones",
      text: "Títulos, fondos, imágenes del menú, Sobre mí y banners del footer.",
      count: "Textos + imágenes",
    },
  ];

  if (view === "menu") {
    return (
      <div className="pnl-dash">
        <div className="pnl-dash__head">
          <p className="pnl-kicker">Panel / Contenido</p>
          <h1>¿Qué quieres editar?</h1>
          <p className="pnl-lead">
            Entra en una sección. Cada tarjeta agrupa todo lo relacionado.
          </p>
        </div>

        <div className="pnl-dash__grid">
          {sections.map((section) => (
            <button
              key={section.id}
              type="button"
              className="pnl-dash__card"
              onClick={() => setView(section.id)}
            >
              <span className="pnl-dash__tag">{section.tag}</span>
              <span className="pnl-dash__title">{section.title}</span>
              <span className="pnl-dash__text">{section.text}</span>
              <span className="pnl-dash__foot">
                <span>{section.count}</span>
                <span aria-hidden>→</span>
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        className="pnl-dash__back"
        onClick={() => setView("menu")}
      >
        <span aria-hidden>←</span> Volver al panel
      </button>

      {view === "portada" ? (
        <>
          <section className="pnl-section">
            <div className="pnl-section__head">
              <p className="pnl-kicker">01 / Portada</p>
              <h1>Portada</h1>
              <p className="pnl-lead">
                Las tres imágenes grandes, el banner bajo Libros y el vídeo de
                la primera pantalla.
              </p>
            </div>

            <h2 className="pnl-subtitle">Imágenes de la portada</h2>
            <div className="pnl-grid pnl-grid--3">
              {SLIDES.map((slot) => (
                <MediaCard key={slot} slot={slot} revision={revision} />
              ))}
            </div>

            <h2 className="pnl-subtitle">Banner bajo Libros</h2>
            <div className="pnl-grid">
              <MediaCard
                slot="banner-1"
                revision={revision}
                variant="banner"
                href={bannerHref}
                note="Recomendado: 1340 × 400 px · horizontal (proporción 3.35:1). Se muestra con recorte fijo, igual que ahora."
              />
            </div>
          </section>

          <section className="pnl-section">
            <div className="pnl-section__head">
              <p className="pnl-kicker">Vídeo</p>
              <h2>Vídeo del hero</h2>
              <p className="pnl-lead">
                Se muestra el vídeo activo ahora mismo. Puedes subir un archivo
                o usar un link de YouTube desde esta misma tarjeta.
              </p>
            </div>

            <VideoCard
              revision={revision}
              hasVideoFile={hasVideoFile}
              youtubeUrl={youtubeUrl}
            />
          </section>
        </>
      ) : view === "novedades" ? (
        <section className="pnl-section">
          <PanelNews initial={news} />
        </section>
      ) : view === "videos" ? (
        <section className="pnl-section">
          <PanelVideos initial={videos} />
        </section>
      ) : view === "libros" ? (
        <section className="pnl-section">
          <PanelBooks initial={books} notes={settings.bookNotes} />
        </section>
      ) : view === "recursos" ? (
        <section className="pnl-section">
          <PanelResources initial={resources} ready={resourcesReady} />
        </section>
      ) : view === "boton" ? (
        <section className="pnl-section">
          <PanelShop initial={settings} ready={settingsReady} />
        </section>
      ) : view === "config" ? (
        <section className="pnl-section">
          <PanelSettings
            initial={settings}
            mediaVersions={mediaVersions}
            settingsReady={settingsReady}
            mediaReady={mediaReady}
          />
        </section>
      ) : (
        <section className="pnl-section">
          <PanelPromos initial={promos} />
        </section>
      )}
    </>
  );
}
