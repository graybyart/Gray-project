"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Diseno3Footer } from "@/app/diseno-3/diseno-3-footer";
import {
  siteSettingsDefaults,
  type HomeSectionAnchors,
} from "@/content/site-settings";
import { homeSectionHref } from "@/lib/routes";
import { useT } from "@/lib/i18n";
import "./not-found-page.css";

/**
 * 404 con el lenguaje visual de Diseño 3.
 *
 * `page` es la página completa (con footer propio). `embedded` se usa dentro
 * de un layout que ya aporta el footer, como el error boundary del sitio.
 */
export function NotFoundPage({
  variant = "page",
}: {
  variant?: "page" | "embedded";
}) {
  const t = useT();
  const [anchors, setAnchors] = useState<HomeSectionAnchors>(
    siteSettingsDefaults.sectionAnchors,
  );

  useEffect(() => {
    let active = true;
    fetch("/api/site-settings/footer", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { sectionAnchors?: HomeSectionAnchors } | null) => {
        if (active && data?.sectionAnchors) setAnchors(data.sectionAnchors);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const content = (
    <>
      <Link className="d3-404__brand" href="/" aria-label="GRAYBY — inicio">
        <Image
          src="/media/logo-alternative/logo-gris.png"
          alt="GRAYBY"
          width={744}
          height={271}
          sizes="(max-width: 767px) 42vw, 14rem"
          className="d3-404__brand-logo"
        />
      </Link>

      <span className="d3-404__code" aria-hidden="true">
        404
      </span>

      <p className="d3-404__eyebrow">{t("Error 404")}</p>
      <h1 className="d3-404__title">{t("Esta página no existe")}</h1>
      <p className="d3-404__text">
        {t("La pieza puede haberse retirado o la dirección está mal escrita.")}
      </p>

      <div className="d3-404__actions">
        <Link href="/" className="d3-404__btn">
          {t("Volver al inicio")}
        </Link>
        <Link
          href={homeSectionHref(anchors, "books")}
          className="d3-404__btn d3-404__btn--ghost"
        >
          {t("Ver libros")}
        </Link>
      </div>
    </>
  );

  if (variant === "embedded") {
    return (
      <div className="d3-404 d3-404--embedded">
        <div className="d3-404__main">{content}</div>
      </div>
    );
  }

  return (
    <div className="d3-404 not-found-page">
      <main className="d3-404__main">{content}</main>

      <div className="wb3">
        <Diseno3Footer variant="split" basePath="/" />
      </div>
    </div>
  );
}
