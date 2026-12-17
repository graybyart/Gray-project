"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  formatResourceDate,
  resourceCoverSrc,
  type ResourceRecord,
} from "@/content/resources";
import { resourcePath } from "@/lib/routes";
import { deleteResource } from "./actions";
import { ResourceEditor } from "./resource-editor";
import "./panel-resources.css";

type Notice = { tone: "ok" | "error"; text: string } | null;

export function PanelResources({
  initial,
  ready,
}: {
  initial: ResourceRecord[];
  ready: boolean;
}) {
  const [items, setItems] = useState<ResourceRecord[]>(initial);
  const [editing, setEditing] = useState<ResourceRecord | null>(null);
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [removing, setRemoving] = useState<number | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza con el servidor
    setItems(initial);
  }, [initial]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [creating, editing]);

  if (!ready) {
    return (
      <>
        <div className="pnl-section__head">
          <p className="pnl-kicker">06 / Contenido</p>
          <h2>Recursos</h2>
          <p className="pnl-lead">
            Artículos con portada, texto enriquecido, imágenes y PDFs.
          </p>
        </div>
        <p className="pnl-alert" role="status">
          Para publicar recursos, ejecuta una vez el archivo{" "}
          <code>supabase/resources.sql</code> en el SQL Editor de Supabase.
        </p>
      </>
    );
  }

  const onSaved = (record: ResourceRecord) => {
    setItems((current) => {
      const exists = current.some((item) => item.id === record.id);
      if (!exists) return [record, ...current];
      return current.map((item) => (item.id === record.id ? record : item));
    });
    setEditing(record);
    setCreating(false);
  };

  const onRemove = async (item: ResourceRecord) => {
    if (
      !window.confirm(
        `¿Eliminar «${item.title}»? El artículo dejará de estar disponible. Esta acción no se puede deshacer.`,
      )
    ) {
      return;
    }
    setRemoving(item.id);
    const result = await deleteResource(item.id);
    setRemoving(null);
    if (!result.ok) {
      setNotice({ tone: "error", text: result.message });
      return;
    }
    setItems((current) => current.filter((entry) => entry.id !== item.id));
    setNotice({ tone: "ok", text: "Recurso eliminado." });
  };

  if (creating) {
    return (
      <ResourceEditor
        key="new"
        initial={null}
        onSaved={onSaved}
        onCancel={() => setCreating(false)}
      />
    );
  }

  if (editing) {
    return (
      <ResourceEditor
        key={editing.id}
        initial={editing}
        onSaved={onSaved}
        onCancel={() => setEditing(null)}
      />
    );
  }

  return (
    <>
      <div className="pnl-section__head">
        <p className="pnl-kicker">06 / Contenido</p>
        <h2>Recursos</h2>
        <p className="pnl-lead">
          Artículos públicos en <code>/recursos</code>: portada, texto con
          formato, imágenes dentro del texto y PDFs descargables.
        </p>
      </div>

      <div className="pre-bar">
        <button
          type="button"
          className="pnl-btn pnl-btn--solid"
          onClick={() => {
            setNotice(null);
            setCreating(true);
          }}
        >
          Nuevo recurso
        </button>
        <p className="pnl-hint">
          {items.length} {items.length === 1 ? "recurso" : "recursos"} ·{" "}
          {items.filter((item) => item.published).length} publicados
        </p>
      </div>

      {notice ? (
        <p className={`pnl-notice pnl-notice--${notice.tone}`} role="status">
          {notice.text}
        </p>
      ) : null}

      {items.length === 0 ? (
        <p className="pnl-hint">
          Todavía no hay recursos. Pulsa “Nuevo recurso” para escribir el
          primero.
        </p>
      ) : (
        <ul className="pre-list">
          {items.map((item) => {
            const cover = resourceCoverSrc(item);
            return (
              <li key={item.id} className="pre-item">
                <span className="pre-item__media">
                  {cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={cover} alt="" />
                  ) : (
                    <span aria-hidden="true">Sin portada</span>
                  )}
                </span>

                <div className="pre-item__body">
                  <p className="pre-item__meta">
                    <span
                      className={`pre-badge${item.published ? " is-live" : ""}`}
                    >
                      {item.published ? "Publicado" : "Borrador"}
                    </span>
                    <span>{formatResourceDate(item.publishedAt, "es")}</span>
                  </p>
                  <h3 className="pre-item__title">{item.title}</h3>
                  <p className="pre-item__slug">/recursos/{item.slug}</p>
                </div>

                <div className="pre-item__actions">
                  <button
                    type="button"
                    className="pnl-btn pnl-btn--ghost pnl-btn--small"
                    onClick={() => setEditing(item)}
                  >
                    Editar
                  </button>
                  <Link
                    className="pnl-btn pnl-btn--ghost pnl-btn--small"
                    href={resourcePath(item.slug)}
                    target="_blank"
                  >
                    Ver
                  </Link>
                  <button
                    type="button"
                    className="pnl-btn pnl-btn--danger pnl-btn--small"
                    onClick={() => onRemove(item)}
                    disabled={removing === item.id}
                  >
                    {removing === item.id ? "…" : "Eliminar"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
