"use client";

import Link from "next/link";
import {
  formatResourceDate,
  resourceCoverSrc,
  type ResourceRecord,
} from "@/content/resources";
import { resourcePath } from "@/lib/routes";
import { cloudinaryImageUrl } from "@/lib/cloudinary-image";
import { useLang } from "@/lib/i18n";
import "./recursos.css";

export function RecursosView({ items }: { items: ResourceRecord[] }) {
  const { lang } = useLang();
  const isEnglish = lang === "en";

  return (
    <div className="rec-page">
      <div className="rec-wrap">
        <Link className="rec-back" href="/">
          <span aria-hidden="true">←</span>
          {isEnglish ? "Back to home" : "Volver al inicio"}
        </Link>

        <header className="rec-head" style={{ marginTop: "clamp(28px,4vw,44px)" }}>
          <p className="rec-eyebrow">Recursos</p>
          <h1 className="rec-title">{isEnglish ? "Resources" : "Recursos"}</h1>
          <p className="rec-lead">
            {isEnglish
              ? "Notes, guides and files. Everything published here can be read online and downloaded."
              : "Notas, guías y archivos. Todo lo que se publica acá se puede leer en línea y descargar."}
          </p>
        </header>

        {items.length === 0 ? (
          <p className="rec-empty">
            {isEnglish
              ? "There are no resources yet."
              : "Todavía no hay recursos publicados."}
          </p>
        ) : (
          <ul className="rec-grid">
            {items.map((item) => {
              const cover = resourceCoverSrc(item);
              return (
                <li key={item.id}>
                  <Link
                    className={`rec-card${cover ? "" : " rec-card--empty"}`}
                    href={resourcePath(item.slug)}
                  >
                    <div className="rec-card__media">
                      {cover ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={cloudinaryImageUrl(cover, 800)}
                          alt=""
                          loading="lazy"
                          decoding="async"
                        />
                      ) : null}
                      <span className="rec-card__shade" aria-hidden="true" />
                      <div className="rec-card__caption">
                        <time className="rec-card__date" dateTime={item.publishedAt}>
                          {formatResourceDate(
                            item.publishedAt,
                            isEnglish ? "en" : "es",
                          )}
                        </time>
                        <h2 className="rec-card__title">{item.title}</h2>
                        {item.excerpt ? (
                          <p className="rec-card__excerpt">{item.excerpt}</p>
                        ) : null}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
