/**
 * Estado global de los visores de vídeo.
 *
 * La solapa de WhatsApp escucha este aviso para esconderse mientras hay un
 * vídeo abierto en un modal y volver a mostrarse al cerrarlo.
 */

const VIDEO_MODAL_EVENT = "grayby:video-modal";

type VideoModalDetail = { open: boolean };

export function setVideoModalOpen(open: boolean) {
  if (typeof document === "undefined") return;

  if (open) {
    document.body.dataset.videoModal = "true";
  } else {
    delete document.body.dataset.videoModal;
  }

  document.dispatchEvent(
    new CustomEvent<VideoModalDetail>(VIDEO_MODAL_EVENT, {
      detail: { open },
    }),
  );
}

export function isVideoModalOpen() {
  return (
    typeof document !== "undefined" &&
    document.body.dataset.videoModal === "true"
  );
}

export function subscribeVideoModal(listener: (open: boolean) => void) {
  const handler = (event: Event) => {
    const detail = (event as CustomEvent<VideoModalDetail>).detail;
    listener(Boolean(detail?.open));
  };

  document.addEventListener(VIDEO_MODAL_EVENT, handler);
  return () => document.removeEventListener(VIDEO_MODAL_EVENT, handler);
}
