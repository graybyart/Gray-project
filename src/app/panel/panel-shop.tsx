"use client";

import { useState } from "react";
import type { SiteSettings } from "@/content/site-settings";
import { saveShopSettings } from "./actions";
import "./panel-shop.css";

type Notice = { tone: "ok" | "error"; text: string } | null;

export function PanelShop({
  initial,
  ready,
}: {
  initial: SiteSettings;
  ready: boolean;
}) {
  const [buyLabel, setBuyLabel] = useState(initial.shop.buyLabel);
  const [buyLabelEn, setBuyLabelEn] = useState(initial.shop.buyLabelEn);
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setNotice(null);
    const result = await saveShopSettings(new FormData(event.currentTarget));
    setSaving(false);
    setNotice(
      result.ok
        ? {
            tone: "ok",
            text: "Botón guardado. La ficha ya usa el texto nuevo.",
          }
        : { tone: "error", text: result.message },
    );
  };

  return (
    <form className="shop-panel" onSubmit={onSubmit}>
      <div className="shop-panel__head">
        <div>
          <p className="pnl-kicker">Tienda / Botón</p>
          <h1>Botón de compra</h1>
          <p className="pnl-lead">
            El texto que cierra la oferta en la ficha del libro. Se muestra en
            mayúsculas por el estilo del sitio.
          </p>
        </div>
        <span className="pnl-pill pnl-pill--ok">Publicado</span>
      </div>

      {!ready ? (
        <p className="pnl-alert" role="status">
          Para guardar cambios, ejecutá una vez{" "}
          <code>supabase/site_settings.sql</code> en el SQL Editor de Supabase.
        </p>
      ) : null}

      <div className="shop-panel__grid">
        <section className="pnl-card">
          <div className="pnl-card__head">
            <div>
              <h2>Textos del botón</h2>
              <p>Español e inglés. Máximo 60 caracteres.</p>
            </div>
          </div>
          <div className="pnl-card__body">
            <label className="pnl-field">
              <span>Texto · ES</span>
              <input
                name="buyLabel"
                value={buyLabel}
                onChange={(event) => setBuyLabel(event.target.value)}
                maxLength={60}
                required
              />
            </label>
            <label className="pnl-field">
              <span>Texto · EN</span>
              <input
                name="buyLabelEn"
                value={buyLabelEn}
                onChange={(event) => setBuyLabelEn(event.target.value)}
                maxLength={60}
              />
            </label>

            <div className="shop-preview">
              <p className="shop-preview__label">Vista previa</p>
              <span className="shop-preview__btn">
                {buyLabel.trim() || "Comprar libro completo"}{" "}
                <span aria-hidden="true">→</span>
              </span>
              <p className="shop-preview__en">
                EN: {buyLabelEn.trim() || "Buy complete book"}
              </p>
            </div>

            <div className="shop-panel__save">
              <button
                className="pnl-btn pnl-btn--solid"
                type="submit"
                disabled={saving || !ready}
              >
                {saving ? "Guardando…" : "Guardar cambios"}
              </button>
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
        </section>
      </div>
    </form>
  );
}
