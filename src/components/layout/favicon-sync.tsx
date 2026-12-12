"use client";

import { useEffect } from "react";

type FaviconMeta = {
  uploaded?: boolean;
  href?: string;
  contentType?: string;
};

const EVENT = "grayby:favicon";

function setIconLinks(href: string, contentType?: string) {
  /* No se quitan los <link> que renderiza React: si se desmontan por fuera,
     su fiber queda apuntando a un nodo sin padre y el siguiente render de la
     app (por ejemplo, después de una Server Action) rompe con removeChild.
     Se actualizan en el lugar y solo se agregan los que falten. */
  const selectors =
    'link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]';
  const existing = Array.from(
    document.querySelectorAll<HTMLLinkElement>(selectors),
  );

  for (const link of existing) {
    link.href = href;
    if (contentType) link.type = contentType;
  }

  const rels = new Set(
    existing.map((link) => link.getAttribute("rel") ?? link.rel),
  );

  const add = (rel: string, extra: Record<string, string> = {}) => {
    if (rels.has(rel)) return;
    const link = document.createElement("link");
    link.rel = rel;
    link.href = href;
    if (contentType) link.type = contentType;
    for (const [key, value] of Object.entries(extra)) {
      link.setAttribute(key, value);
    }
    document.head.append(link);
  };

  add("icon", { sizes: "any" });
  add("shortcut icon");
  add("apple-touch-icon");
}

/**
 * Mantiene el favicon versionado. El panel avisa por localStorage/evento
 * cuando sube uno nuevo, así las pestañas abiertas lo actualizan sin esperar.
 */
export function FaviconSync() {
  useEffect(() => {
    let active = true;

    const apply = async () => {
      const meta = await fetch("/api/favicon/meta", { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : null))
        .catch(() => null);
      if (!active) return;
      const data = meta as FaviconMeta | null;
      if (!data?.href) return;
      setIconLinks(data.href, data.contentType);
    };

    apply();

    const onStorage = (event: StorageEvent) => {
      if (event.key === "grayby-favicon-version") apply();
    };
    const onCustom = () => apply();

    window.addEventListener("storage", onStorage);
    window.addEventListener(EVENT, onCustom);
    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(EVENT, onCustom);
    };
  }, []);

  return null;
}
