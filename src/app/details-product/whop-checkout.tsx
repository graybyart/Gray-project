"use client";

import { Checkout, CheckoutElement, WhopElements } from "@whop/elements-react";
import { loadWhop } from "@whop/elements";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { pick, useLang } from "@/lib/i18n";
import "./whop-checkout.css";

/** Carga del checkout: diseño mínimo de GRAYBY, sin precio todavía. */
function CheckoutLoading({
  bookTitle,
  lang,
}: {
  bookTitle: string;
  lang: "es" | "en";
}) {
  return (
    <div className="whop-loading" role="status" aria-live="polite">
      <p className="whop-loading__wordmark">
        GRAY<b>BY</b>
      </p>
      <div className="whop-loading__rule" aria-hidden="true" />

      <p className="whop-loading__title">
        {pick(lang, "Preparando el pago", "Preparing payment")}
      </p>
      <p className="whop-loading__hint">
        {pick(lang, "No cierres esta ventana.", "Do not close this window.")}
      </p>

      <div className="whop-loading__dots" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>

      <div className="whop-loading__product">
        <div>
          <b>{bookTitle || pick(lang, "Libro digital", "Digital book")}</b>
          <small>{pick(lang, "Libro digital · PDF", "Digital book · PDF")}</small>
        </div>
      </div>

      <p className="whop-loading__fine">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <rect x="5" y="10" width="14" height="10" rx="1.5" />
          <path d="M8 10V7a4 4 0 0 1 8 0v3" />
        </svg>
        {pick(lang, "Procesado por Whop · conexión segura", "Processed by Whop · secure connection")}
      </p>
    </div>
  );
}

/**
 * Checkout de Whop dentro de la ficha.
 *
 * El componente se importa de forma dinámica desde la ficha, así que el SDK
 * solo se descarga cuando la persona pulsa comprar. El Plan ID define el
 * precio y la moneda: el navegador nunca envía un importe.
 */
export function WhopCheckoutModal({
  planId,
  returnUrl,
  bookSlug,
  bookTitle,
  onClose,
}: {
  planId: string;
  returnUrl: string;
  bookSlug: string;
  bookTitle: string;
  onClose: () => void;
}) {
  const { lang } = useLang();
  const elements = useMemo(() => loadWhop(), []);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);

    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div
      className="whop-checkout-modal"
      role="dialog"
      aria-modal="true"
      aria-label={pick(
        lang,
        `Comprar ${bookTitle || "libro"}`,
        `Buy ${bookTitle || "book"}`,
      )}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="whop-checkout-modal__panel">
        <div className="whop-checkout-modal__bar">
          <span className="whop-checkout-modal__step">
            {pick(lang, "Pago seguro", "Secure payment")}
          </span>
          <button
            ref={closeRef}
            type="button"
            className="whop-checkout-modal__close"
            aria-label={pick(lang, "Cerrar checkout", "Close checkout")}
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <WhopElements
          elements={elements}
          locale={lang === "en" ? "en" : "es"}
          onLoadError={() => setLoadError(true)}
          appearance={{ theme: { appearance: "light" } }}
        >
          <Checkout
            plan={planId}
            metadata={{ book_slug: bookSlug }}
            returnUrl={returnUrl}
            fallback={<CheckoutLoading bookTitle={bookTitle} lang={lang} />}
          >
            <CheckoutElement />
          </Checkout>
        </WhopElements>

        {loadError ? (
          <p className="whop-checkout-modal__status" role="alert">
            {pick(
              lang,
              "No se pudo cargar el checkout.",
              "The checkout could not be loaded.",
            )}{" "}
            <a
              href={`https://whop.com/checkout/${encodeURIComponent(planId)}/`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {pick(lang, "Abrir en Whop", "Open on Whop")}
            </a>
            .
          </p>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
