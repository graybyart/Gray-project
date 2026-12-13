"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { site, whatsappUrl } from "@/config/site";
import { subscribeVideoModal } from "@/lib/video-modal";
import "./whatsapp-tab.css";

/** Rutas internas donde no tiene sentido mostrar el acceso público. */
const HIDDEN_PREFIXES = ["/panel", "/desing-system", "/diseno-3"];

/**
 * Solapa lateral fija con acceso directo a WhatsApp.
 * Aparece recién al pasar la mitad del recorrido de la página. Colapsada
 * muestra solo el icono; al pasar el cursor (o enfocar) crece hacia arriba
 * y muestra la etiqueta girada arriba, con el icono abajo.
 */
export function WhatsappTab() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [phone, setPhone] = useState<string>(site.whatsappPhone);

  useEffect(() => subscribeVideoModal(setVideoModalOpen), []);

  useEffect(() => {
    let active = true;
    fetch("/api/site-settings/whatsapp", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { whatsappPhone?: string } | null) => {
        if (active && data?.whatsappPhone) setPhone(data.whatsappPhone);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      const scrollable = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight,
      );
      setVisible(scrollable > 0 && window.scrollY > scrollable / 2);
    };

    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", update);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", update);
    };
  }, [pathname]);

  if (
    HIDDEN_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    return null;
  }

  const shown = visible && !videoModalOpen;

  return (
    <a
      className={`wa-tab${shown ? " is-visible" : ""}`}
      href={whatsappUrl(phone)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Escribir por WhatsApp"
      aria-hidden={!shown}
      tabIndex={shown ? undefined : -1}
    >
      <span className="wa-tab__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
        </svg>
      </span>
      <span className="wa-tab__label">WhatsApp</span>
    </a>
  );
}
