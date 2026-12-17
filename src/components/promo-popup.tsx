"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PromotionPublic } from "@/content/promotion";
import { celebrate } from "@/lib/celebrate";
import { cloudinaryImageUrl } from "@/lib/cloudinary-image";
import "./promo-popup.css";

export function PromoPopup({ promos = [] }: { promos?: PromotionPublic[] }) {
  const [promo, setPromo] = useState<PromotionPublic | null>(null);
  const [open, setOpen] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (promos.length === 0) return;

    let seen: string | null = null;
    try {
      seen = sessionStorage.getItem("promo-seen");
    } catch {
      seen = null;
    }
    if (seen) return;

    const pick = promos[Math.floor(Math.random() * promos.length)];
    if (!pick?.imageUrl) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect -- abrir el aviso al entrar
    setPromo(pick);
    setOpen(true);
  }, [promos]);

  const close = useCallback(() => {
    setOpen(false);
    if (promo) {
      try {
        sessionStorage.setItem("promo-seen", promo.version || "1");
      } catch {
        /* sessionStorage bloqueado: se cerrará igual. */
      }
    }
  }, [promo]);

  useEffect(() => {
    if (!open) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        return;
      }
      if (event.key !== "Tab") return;

      const dialog = overlayRef.current;
      if (!dialog) return;
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null);
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    overlayRef.current?.focus();

    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
      previousFocus?.focus();
    };
  }, [open, close]);

  /* Confeti al ver la promoción, si la promoción lo tiene activado. */
  useEffect(() => {
    if (!open || !promo?.confetti) return;
    const timer = window.setTimeout(() => void celebrate(), 250);
    return () => window.clearTimeout(timer);
  }, [open, promo]);

  if (!open || !promo) return null;

  return (
    <div
      ref={overlayRef}
      className="promo-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={promo.title || "Promoción"}
      tabIndex={-1}
      data-lenis-prevent=""
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <button
        ref={closeRef}
        type="button"
        className="promo-close"
        onClick={close}
        aria-label="Cerrar promoción"
      >
        ×
      </button>

      <div className="promo-dialog">
        {promo.title ? <h2 className="promo-title">{promo.title}</h2> : null}
        <div className="promo-media">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cloudinaryImageUrl(promo.imageUrl, 900)}
            alt={promo.title || "Promoción"}
          />
        </div>
        {promo.description ? (
          <p className="promo-desc">{promo.description}</p>
        ) : null}
      </div>
    </div>
  );
}
