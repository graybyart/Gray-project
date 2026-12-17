"use client";

import Link from "next/link";
import {
  formatResourceDate,
  formatResourceSize,
  resourceCoverSrc,
  resourceFileLabel,
  type ResourceRecord,
} from "@/content/resources";
import { cloudinaryImageUrl } from "@/lib/cloudinary-image";
import { useLang } from "@/lib/i18n";
import "../recursos.css";

export function RecursoView({ item }: { item: ResourceRecord }) {
  const { lang } = useLang();
  const isEnglish = lang === "en";
  const cover = resourceCoverSrc(item);

  return (
    <div className="rec-page">
      <div className="rec-wrap">
        <article className="rec-article">
          <Link className="rec-back" href="/recursos">
            <span aria-hidden="true">←</span>
            {isEnglish ? "All resources" : "Todos los recursos"}
          </Link>

          <header className="rec-article__head">
            <time className="rec-article__date" dateTime={item.publishedAt}>
              {formatResourceDate(item.publishedAt, isEnglish ? "en" : "es")}
            </time>
            <h1 className="rec-article__title">{item.title}</h1>
            {item.excerpt ? (
              <p className="rec-article__excerpt">{item.excerpt}</p>
            ) : null}
          </header>

          {cover ? (
            <figure className="rec-article__cover">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cloudinaryImageUrl(cover, 1200)}
                alt=""
                decoding="async"
              />
            </figure>
          ) : null}

          <div
            className="rec-prose"
            // El HTML se sanea al guardarlo desde el panel (sanitize-html).
            dangerouslySetInnerHTML={{ __html: item.body }}
          />

          {item.attachments.length > 0 ? (
            <section className="rec-files" aria-label={isEnglish ? "Attachments" : "Adjuntos"}>
              <h2 className="rec-files__title">
                {isEnglish ? "Attachments" : "Adjuntos"}
              </h2>
              <ul className="rec-files__list">
                {item.attachments.map((file) => (
                  <li key={file.assetId}>
                    <a
                      className="rec-file"
                      href={`/api/resource-asset/${file.assetId}?download=1`}
                      download={file.filename}
                    >
                      <span className="rec-file__icon" aria-hidden="true">
                        {resourceFileLabel(file.filename, file.contentType)}
                      </span>
                      <span className="rec-file__body">
                        <span className="rec-file__name">{file.filename}</span>
                        <span className="rec-file__meta">
                          {formatResourceSize(file.size)}
                        </span>
                      </span>
                      <span className="rec-file__action">
                        {isEnglish ? "Download" : "Descargar"} ↓
                      </span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <footer className="rec-foot">
            <Link className="rec-back" href="/recursos">
              <span aria-hidden="true">←</span>
              {isEnglish ? "All resources" : "Todos los recursos"}
            </Link>
            <Link className="rec-back" href="/">
              {isEnglish ? "Home" : "Inicio"}
            </Link>
          </footer>
        </article>
      </div>
    </div>
  );
}
