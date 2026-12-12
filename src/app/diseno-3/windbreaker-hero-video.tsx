"use client";

import { useEffect, useRef, useState } from "react";
import { DEFAULT_HERO_YOUTUBE_ID } from "@/content/home-hero";
import { useT } from "@/lib/i18n";

type WindbreakerHeroVideoProps = {
  /** ID de YouTube del vídeo que se muestra en el héroe. */
  videoId?: string;
  /** Configuración leída en el servidor (panel). */
  config?: { youtubeId: string | null; hasVideoFile: boolean } | null;
};

const EMBED = "https://www.youtube.com/embed";

type YTPlayer = {
  mute: () => void;
  playVideo: () => void;
  pauseVideo: () => void;
  destroy: () => void;
};

type YTEvent = { target: YTPlayer; data: number };

type YouTubeApi = {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      playerVars: Record<string, string | number>;
      events: {
        onReady: (event: YTEvent) => void;
        onStateChange: (event: YTEvent) => void;
      };
    },
  ) => YTPlayer;
};

let youtubeApi: Promise<YouTubeApi> | null = null;

/** Carga la IFrame API de YouTube una sola vez. */
function loadYouTubeApi(): Promise<YouTubeApi> {
  if (youtubeApi) return youtubeApi;

  youtubeApi = new Promise<YouTubeApi>((resolve) => {
    const scope = window as Window & {
      YT?: YouTubeApi;
      onYouTubeIframeAPIReady?: () => void;
    };

    if (scope.YT?.Player) {
      resolve(scope.YT);
      return;
    }

    const previous = scope.onYouTubeIframeAPIReady;
    scope.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (scope.YT) resolve(scope.YT);
    };

    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    document.head.append(script);
  });

  return youtubeApi;
}

/**
 * PV en la esquina inferior derecha del héroe, como el de diseño 2.
 * Va posicionado sobre la primera pantalla y se desplaza con la página.
 */
export function WindbreakerHeroVideo({
  videoId = DEFAULT_HERO_YOUTUBE_ID,
  config = null,
}: WindbreakerHeroVideoProps) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const hostRef = useRef<HTMLSpanElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);

  const customVideo = Boolean(config?.hasVideoFile);
  const activeYoutube = config?.youtubeId || videoId;

  /* Se queda pegado a la esquina inferior derecha de la imagen del héroe:
     mientras la imagen llena la pantalla, flota abajo; cuando su borde
     inferior sube, el vídeo sube con él.

     En teléfonos donde el hero entra completo en pantalla, la tarjeta se
     posiciona absoluta respecto del hero y scrollea con la página de forma
     nativa (sin leer layout ni escribir transform en cada frame). En heroes
     más altos que la pantalla se mantiene el modo fixed con transform. */
  useEffect(() => {
    const button = buttonRef.current;
    const hero = document.querySelector<HTMLElement>(".p-header-kv");
    if (!button || !hero) return;

    type Mode = "absolute" | "fixed-mobile" | "fixed-desktop";

    let mode: Mode = "fixed-desktop";
    let frame = 0;
    let idle = 0;
    let lastWidth = window.innerWidth;

    const clearStyles = () => {
      button.style.position = "";
      button.style.top = "";
      button.style.bottom = "";
      button.style.transform = "";
      button.style.willChange = "";
      button.style.visibility = "";
    };

    const computeMode = (): Mode => {
      if (!window.matchMedia("(max-width: 899px)").matches) {
        return "fixed-desktop";
      }
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const fits = hero.getBoundingClientRect().height <= viewportHeight;
      return fits ? "absolute" : "fixed-mobile";
    };

    const pauseWhileScrolling = () => {
      playerRef.current?.pauseVideo();
      window.clearTimeout(idle);
      idle = window.setTimeout(() => {
        playerRef.current?.playVideo();
      }, 220);
    };

    /* Dentro del documento, en el borde inferior del hero. Así el scroll
       nativo mueve la tarjeta con el contenido, sin lag ni redondeos. */
    const placeAbsolute = () => {
      const parent = button.offsetParent as HTMLElement | null;
      const parentTop = parent ? parent.getBoundingClientRect().top : 0;
      const top =
        hero.getBoundingClientRect().bottom -
        parentTop -
        button.offsetHeight -
        12;

      button.style.position = "absolute";
      button.style.top = `${top}px`;
      button.style.bottom = "auto";
      button.style.transform = "";
      button.style.willChange = "";
      button.style.visibility = "";
    };

    const updateFixed = () => {
      frame = 0;
      const rect = hero.getBoundingClientRect();

      if (mode === "fixed-mobile") {
        button.style.position = "";
        button.style.top = "";
        button.style.bottom = "12px";
        const shift = Math.max(0, window.innerHeight - rect.bottom);
        button.style.transform =
          shift > 0 ? `translate3d(0, ${-shift}px, 0)` : "";
        button.style.willChange = "transform";
        button.style.visibility = rect.bottom <= 0 ? "hidden" : "visible";
        return;
      }

      button.style.position = "";
      button.style.top = "";
      const bottom = Math.max(0, window.innerHeight - rect.bottom) + 12;
      button.style.bottom = `${bottom}px`;
      button.style.visibility = rect.bottom <= 0 ? "hidden" : "visible";
    };

    const applyMode = () => {
      clearStyles();
      if (mode === "absolute") {
        placeAbsolute();
      } else {
        updateFixed();
      }
    };

    const onScroll = () => {
      if (mode !== "fixed-desktop") pauseWhileScrolling();
      if (mode === "absolute") return;
      if (frame) return;
      frame = window.requestAnimationFrame(updateFixed);
    };

    const onResize = () => {
      const widthChanged = window.innerWidth !== lastWidth;
      lastWidth = window.innerWidth;

      /* La barra de URL cambia el alto sin cambiar el ancho: no hacemos
         cambiar de modo a mitad de un scroll. */
      if (widthChanged) {
        const next = computeMode();
        if (next !== mode) mode = next;
      }

      applyMode();
    };

    mode = computeMode();
    applyMode();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(applyMode).catch(() => {});

    return () => {
      window.clearTimeout(idle);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (frame) window.cancelAnimationFrame(frame);
      clearStyles();
    };
  }, []);

  /* Reproductor mudo en bucle. La portada tapa el reproductor hasta que
     YouTube confirma que está reproduciendo: así nunca se ven su título ni
     su logo. */
  useEffect(() => {
    if (customVideo) return;
    const host = hostRef.current;
    if (!host) return;
    if (!activeYoutube) return;

    let player: YTPlayer | null = null;
    let cancelled = false;
    const container = document.createElement("div");
    container.className = "wb3-pv__player";
    host.append(container);

    loadYouTubeApi().then((YT) => {
      if (cancelled) return;
      player = new YT.Player(container, {
        videoId: activeYoutube,
        playerVars: {
          autoplay: 1,
          mute: 1,
          loop: 1,
          playlist: activeYoutube,
          controls: 0,
          fs: 0,
          cc_load_policy: 0,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          disablekb: 1,
          iv_load_policy: 3,
        },
        events: {
          onReady: (event) => {
            playerRef.current = event.target;
            event.target.mute();
            event.target.playVideo();
          },
          onStateChange: (event) => setPlaying(event.data === 1),
        },
      });
    });

    return () => {
      cancelled = true;
      playerRef.current = null;
      player?.destroy();
      container.remove();
    };
  }, [activeYoutube, customVideo]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  const modalParams = new URLSearchParams({
    autoplay: "1",
    cc_load_policy: "0",
    rel: "0",
    playsinline: "1",
  });

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="wb3-pv"
        aria-label={t("Reproducir vídeo")}
        onClick={() => setOpen(true)}
      >
        <span className="wb3-pv__frame">
          {customVideo ? (
            <video
              className="wb3-pv__media"
              src="/api/home-hero/video"
              autoPlay
              muted
              loop
              playsInline
            />
          ) : (
            <>
              <span
                ref={hostRef}
                className="wb3-pv__media"
                aria-hidden="true"
              />
              <img
                className="wb3-pv__poster"
                data-playing={playing}
                src={`https://i.ytimg.com/vi/${activeYoutube}/maxresdefault.jpg`}
                alt=""
                onError={(event) => {
                  const img = event.currentTarget;
                  if (!img.dataset.fallback) {
                    img.dataset.fallback = "1";
                    img.src = `https://i.ytimg.com/vi/${activeYoutube}/hqdefault.jpg`;
                  }
                }}
              />
            </>
          )}
          <span className="wb3-pv__play" aria-hidden>
            <svg
              className="wb3-pv__icon"
              viewBox="0 0 57 57"
              focusable="false"
            >
              <circle cx="28.5" cy="28.5" r="28.5" fill="currentColor" />
              <path d="M21 39.34V18.06L39.43 28.7Z" fill="#fff" />
            </svg>
          </span>
        </span>
      </button>

      {open ? (
        <div
          className="wb3-modal"
          role="dialog"
          aria-modal="true"
          aria-label={t("Vídeo")}
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <button
            type="button"
            className="wb3-modal__close"
            aria-label={t("Cerrar vídeo")}
            onClick={() => setOpen(false)}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
          <div className="wb3-modal__body">
            {customVideo ? (
              <video
                className="wb3-pv__modal-video"
                src="/api/home-hero/video"
                controls
                autoPlay
                playsInline
              />
            ) : (
              <iframe
                className="wb3-pv__modal-video"
                src={`${EMBED}/${activeYoutube}?${modalParams.toString()}`}
                title={t("Vídeo")}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
