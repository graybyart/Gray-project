"use client";

import { useRef, useState } from "react";
import {
  footerBannerRatio,
  footerBannerSize,
  homeSectionAnchorMax,
  homeSectionIds,
  homeSectionNames,
  siteHeroTaglineMax,
  siteMediaKeys,
  siteMediaLabels,
  siteMenuItemIds,
  siteMenuSectionNames,
  siteSeoDescriptionMax,
  siteSeoTitleMax,
  type SiteMediaKey,
  type SiteMediaVersions,
  type SiteSettings,
  type SiteSocialCustomLink,
} from "@/content/site-settings";
import { autoTextColor } from "@/lib/section-colors";
import { SOCIAL_ICON_OPTIONS } from "@/content/social-icons";
import {
  removeFavicon,
  removeSiteMedia,
  saveFavicon,
  saveFooterBannerLink,
  saveSiteMedia,
  saveSiteSettings,
} from "./actions";
import "./panel-settings.css";
import "./slug-field.css";

type Notice = { tone: "ok" | "error"; text: string } | null;

type ColorField = {
  label: string;
  name: string;
  value: string;
  fallback: string;
};

function ColorRow({
  title,
  autoName,
  auto,
  fields,
}: {
  title: string;
  autoName: string;
  auto: boolean;
  fields: ColorField[];
}) {
  const [automatic, setAutomatic] = useState(auto);

  return (
    <div className="pnl-settings__color-group">
      <div className="pnl-settings__row">
        <span className="pnl-media__label">{title}</span>
        <label className="pnl-settings__toggle">
          <input
            type="checkbox"
            name={autoName}
            defaultChecked={auto}
            onChange={(event) => setAutomatic(event.target.checked)}
          />
          <span>Automático</span>
        </label>
      </div>
      <div className="pnl-settings__grid">
        {fields.map((field) => (
          <label className="pnl-field pnl-settings__color" key={field.name}>
            <span>{field.label}</span>
            <input
              type="color"
              name={field.name}
              defaultValue={field.value || field.fallback}
              disabled={automatic}
            />
          </label>
        ))}
      </div>
    </div>
  );
}

function MediaSlot({
  mediaKey,
  label,
  hint,
  version,
  wide = false,
  contain = false,
  banner = false,
  hasFallback = false,
  href,
}: {
  mediaKey: SiteMediaKey;
  label: string;
  hint?: string;
  version?: string;
  wide?: boolean;
  /** Para logos: no recortar la imagen dentro del preview. */
  contain?: boolean;
  /** Para banners: preview con la proporción real 3:1. */
  banner?: boolean;
  hasFallback?: boolean;
  /** En los banners del footer: enlace editable de la tarjeta. */
  href?: string;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [bust, setBust] = useState(version ?? "");
  const [preview, setPreview] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, setPending] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [savingLink, setSavingLink] = useState(false);

  const directBust =
    bust && (bust.startsWith("https://") || bust.startsWith("/"))
      ? bust
      : "";
  const src = preview
    ? preview
    : directBust
      ? directBust
      : hasFallback || bust
        ? `/api/site-media/${mediaKey}${bust ? `?v=${encodeURIComponent(bust)}` : ""}`
        : "";

  const onUpload = async (formData: FormData) => {
    setPending(true);
    setNotice(null);
    const file = formData.get("file");
    const result = await saveSiteMedia(formData);
    setPending(false);
    if (result.ok) {
      if (file instanceof File && file.size > 0) {
        setPreview(URL.createObjectURL(file));
      }
      setBust(String(Date.now()));
      setFailed(false);
      setNotice({ tone: "ok", text: "Imagen guardada." });
      if (fileRef.current) fileRef.current.value = "";
    } else {
      setNotice({ tone: "error", text: result.message });
    }
  };

  const onRemove = async () => {
    setRemoving(true);
    setNotice(null);
    const result = await removeSiteMedia(mediaKey);
    setRemoving(false);
    if (result.ok) {
      setPreview(null);
      setBust(String(Date.now()));
      setFailed(false);
      setNotice({ tone: "ok", text: "Imagen eliminada." });
    } else {
      setNotice({ tone: "error", text: result.message });
    }
  };

  const onSaveLink = async (formData: FormData) => {
    setSavingLink(true);
    setNotice(null);
    const result = await saveFooterBannerLink(formData);
    setSavingLink(false);
    setNotice(
      result.ok
        ? { tone: "ok", text: "Enlace del banner guardado." }
        : { tone: "error", text: result.message },
    );
  };

  return (
    <article
      className={`pnl-media-slot${wide ? " pnl-media-slot--wide" : ""}${
        contain ? " pnl-media-slot--contain" : ""
      }${banner ? " pnl-media-slot--banner" : ""}`}
    >
      <div className="pnl-media-slot__preview">
        {src && !failed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" onError={() => setFailed(true)} />
        ) : (
          <span className="pnl-media-slot__empty">Sin imagen</span>
        )}
      </div>
      <p className="pnl-media-slot__label">{label}</p>
      {hint ? <p className="pnl-hint">{hint}</p> : null}

      <form action={onUpload} className="pnl-media-slot__form">
        <input type="hidden" name="key" value={mediaKey} />
        <label className="pnl-file">
          <span>Elegir imagen</span>
          <input
            ref={fileRef}
            name="file"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            required
          />
        </label>
        <div className="pnl-media-slot__actions">
          <button
            type="submit"
            className="pnl-btn pnl-btn--solid pnl-btn--small"
            disabled={pending}
          >
            {pending ? "Subiendo…" : "Subir"}
          </button>
          <button
            type="button"
            className="pnl-btn pnl-btn--ghost pnl-btn--small"
            onClick={onRemove}
            disabled={removing}
          >
            {removing ? "Quitando…" : "Quitar"}
          </button>
        </div>
      </form>

      {href !== undefined ? (
        <form action={onSaveLink} className="pnl-media-slot__form">
          <input type="hidden" name="key" value={mediaKey} />
          <label className="pnl-field">
            <span>Enlace al tocar el banner</span>
            <input
              name="href"
              defaultValue={href}
              placeholder="https://… o /ruta"
              spellCheck={false}
            />
          </label>
          <button
            type="submit"
            className="pnl-btn pnl-btn--solid pnl-btn--small"
            disabled={savingLink}
          >
            {savingLink ? "Guardando…" : "Guardar enlace"}
          </button>
        </form>
      ) : null}

      {notice ? (
        <p className={`pnl-notice pnl-notice--${notice.tone}`} role="status">
          {notice.text}
        </p>
      ) : null}
    </article>
  );
}

type CustomSocialDraft = SiteSocialCustomLink & { key: string };

function SocialCustomEditor({
  initial,
}: {
  initial: SiteSocialCustomLink[];
}) {
  const counter = useRef(0);
  const [items, setItems] = useState<CustomSocialDraft[]>(() =>
    initial.map((item, index) => ({ ...item, key: `social-${index}` })),
  );

  const update = (
    index: number,
    patch: Partial<Omit<CustomSocialDraft, "key">>,
  ) => {
    setItems((current) =>
      current.map((item, currentIndex) =>
        currentIndex === index ? { ...item, ...patch } : item,
      ),
    );
  };

  const add = () => {
    if (items.length >= 8) return;
    counter.current += 1;
    setItems((current) => [
      ...current,
      {
        key: `social-new-${counter.current}`,
        label: "",
        href: "",
        enabled: true,
        icon: "",
      },
    ]);
  };

  const remove = (index: number) => {
    setItems((current) =>
      current.filter((_, currentIndex) => currentIndex !== index),
    );
  };

  return (
    <>
      <div className="pnl-settings__custom-social">
        {items.map((item, index) => (
          <div className="pnl-settings__custom-social-row" key={item.key}>
            <label className="pnl-field">
              <span>Nombre</span>
              <input
                value={item.label}
                onChange={(event) =>
                  update(index, { label: event.target.value })
                }
                maxLength={40}
                placeholder="YouTube"
              />
            </label>
            <label className="pnl-field">
              <span>Enlace</span>
              <input
                value={item.href}
                onChange={(event) =>
                  update(index, { href: event.target.value })
                }
                maxLength={1000}
                placeholder="https://…"
                spellCheck={false}
              />
            </label>
            <label className="pnl-field">
              <span>Ícono</span>
              <select
                value={item.icon}
                onChange={(event) =>
                  update(index, {
                    icon: event.target.value as CustomSocialDraft["icon"],
                  })
                }
              >
                <option value="">Automático</option>
                {SOCIAL_ICON_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="pnl-settings__toggle">
              <input
                type="checkbox"
                checked={item.enabled}
                onChange={(event) =>
                  update(index, { enabled: event.target.checked })
                }
              />
              <span>Mostrar</span>
            </label>
            <button
              type="button"
              className="pnl-btn pnl-btn--ghost pnl-btn--small"
              onClick={() => remove(index)}
            >
              Quitar
            </button>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="pnl-btn pnl-btn--ghost pnl-btn--small"
        onClick={add}
        disabled={items.length >= 8}
      >
        Añadir red social
      </button>
      <input
        type="hidden"
        name="socialCustom"
        value={JSON.stringify(
          items.map((item) => ({
            label: item.label,
            href: item.href,
            enabled: item.enabled,
            icon: item.icon,
          })),
        )}
      />
    </>
  );
}

function FaviconUploader({
  version,
  ready,
}: {
  version?: string;
  ready: boolean;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [bust, setBust] = useState(version ?? "");
  const [preview, setPreview] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, setPending] = useState(false);
  const [removing, setRemoving] = useState(false);

  const directBust =
    bust && (bust.startsWith("https://") || bust.startsWith("/"))
      ? bust
      : "";
  const src = preview
    ? preview
    : directBust
      ? directBust
      : bust
        ? `/api/favicon?v=${encodeURIComponent(bust)}`
        : "/fallback-icon.svg";

  const announce = () => {
    try {
      window.localStorage.setItem("grayby-favicon-version", String(Date.now()));
    } catch {
      /* almacenamiento no disponible */
    }
    window.dispatchEvent(new Event("grayby:favicon"));
  };

  const onUpload = async (formData: FormData) => {
    setPending(true);
    setNotice(null);
    const file = formData.get("file");
    const result = await saveFavicon(formData);
    setPending(false);
    if (!result.ok) {
      setNotice({ tone: "error", text: result.message });
      return;
    }
    if (file instanceof File) setPreview(URL.createObjectURL(file));
    setBust(String(Date.now()));
    if (fileRef.current) fileRef.current.value = "";
    announce();
    setNotice({
      tone: "ok",
      text: "Favicon actualizado. Se aplica en todas las páginas.",
    });
  };

  const onRemove = async () => {
    setRemoving(true);
    setNotice(null);
    const result = await removeFavicon();
    setRemoving(false);
    if (!result.ok) {
      setNotice({ tone: "error", text: result.message });
      return;
    }
    setPreview(null);
    setBust("");
    announce();
    setNotice({ tone: "ok", text: "Favicon quitado." });
  };

  return (
    <article className="pnl-media-slot pnl-media-slot--favicon">
      <div className="pnl-media-slot__preview pnl-favicon-preview">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="Favicon actual" />
      </div>
      <p className="pnl-media-slot__label">Favicon</p>
      <p className="pnl-hint">
        PNG, JPG, SVG o ICO. Usá una imagen cuadrada; se adapta a todos los tamaños.
        Recomendado: 512 × 512 px.
      </p>

      <form action={onUpload} className="pnl-media-slot__form">
        <label className="pnl-file">
          <span>Elegir favicon</span>
          <input
            ref={fileRef}
            name="file"
            type="file"
            accept=".png,.jpg,.jpeg,.svg,.ico,image/png,image/jpeg,image/svg+xml,image/x-icon,image/vnd.microsoft.icon"
            required
            disabled={!ready}
          />
        </label>
        <div className="pnl-media-slot__actions">
          <button
            type="submit"
            className="pnl-btn pnl-btn--solid pnl-btn--small"
            disabled={pending || !ready}
          >
            {pending ? "Subiendo…" : "Subir favicon"}
          </button>
          <button
            type="button"
            className="pnl-btn pnl-btn--ghost pnl-btn--small"
            onClick={onRemove}
            disabled={removing || !ready}
          >
            {removing ? "Quitando…" : "Quitar"}
          </button>
        </div>
      </form>

      {!ready ? (
        <p className="pnl-hint">
          Falta la tabla site_media. Ejecutá supabase/site_settings.sql.
        </p>
      ) : null}

      {notice ? (
        <p className={`pnl-notice pnl-notice--${notice.tone}`} role="status">
          {notice.text}
        </p>
      ) : null}
    </article>
  );
}

export function PanelSettings({
  initial,
  mediaVersions,
  settingsReady,
  mediaReady,
}: {
  initial: SiteSettings;
  mediaVersions: SiteMediaVersions;
  settingsReady: boolean;
  mediaReady: boolean;
}) {
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, setSaving] = useState(false);

  const onSave = async (formData: FormData) => {
    setSaving(true);
    setNotice(null);
    const result = await saveSiteSettings(formData);
    setSaving(false);
    setNotice(
      result.ok
        ? { tone: "ok", text: "Configuración guardada." }
        : { tone: "error", text: result.message },
    );
  };

  return (
    <>
      <div className="pnl-section__head">
        <p className="pnl-kicker">07 / Configuración</p>
        <h2>Configuraciones</h2>
        <p className="pnl-lead">
          Títulos, fondos, imágenes del menú, sección Sobre mí y banners del
          footer. Los cambios se aplican a la home y a las páginas públicas.
        </p>
      </div>

      {!settingsReady ? (
        <p className="pnl-alert" role="status">
          Para guardar las configuraciones, ejecutá una vez{" "}
          <code>supabase/site_settings.sql</code> en el SQL Editor de Supabase.
        </p>
      ) : null}
      {!mediaReady ? (
        <p className="pnl-alert" role="status">
          Para subir imágenes, ejecutá una vez la tabla{" "}
          <code>site_media</code> del archivo{" "}
          <code>supabase/site_settings.sql</code>.
        </p>
      ) : null}

      <form action={onSave} className="pnl-settings__form">
        <h3 className="pnl-subtitle">SEO de la portada</h3>
        <p className="pnl-hint">
          Así aparece la portada en Google y al compartir el enlace. Si dejás
          un campo vacío, se usa el título o la descripción por defecto.
          Recomendado: título hasta 60 caracteres y descripción hasta 155.
        </p>
        <div className="pnl-settings__grid">
          <label className="pnl-field">
            <span>Título SEO</span>
            <input
              name="homeSeoTitle"
              defaultValue={initial.seo.homeTitle}
              maxLength={siteSeoTitleMax}
              placeholder="GRAYBY — Dibujo, libros y recursos"
            />
          </label>
        </div>
        <label className="pnl-field">
          <span>Descripción SEO</span>
          <textarea
            name="homeSeoDescription"
            defaultValue={initial.seo.homeDescription}
            maxLength={siteSeoDescriptionMax}
            rows={3}
            placeholder="Explorá la obra, los libros y los recursos de Grayby."
            className="pnl-books__textarea"
          />
        </label>

        <h3 className="pnl-subtitle">SEO de las secciones</h3>
        <p className="pnl-hint">
          Título y descripción de las páginas de Libros y Recursos. El SEO de
          cada libro y de cada recurso se edita dentro de su ficha.
        </p>
        <div className="pnl-settings__grid">
          <label className="pnl-field">
            <span>Libros · Título SEO</span>
            <input
              name="booksSeoTitle"
              defaultValue={initial.seo.booksTitle}
              maxLength={siteSeoTitleMax}
              placeholder="Libros"
            />
          </label>
          <label className="pnl-field">
            <span>Recursos · Título SEO</span>
            <input
              name="resourcesSeoTitle"
              defaultValue={initial.seo.resourcesTitle}
              maxLength={siteSeoTitleMax}
              placeholder="Recursos"
            />
          </label>
        </div>
        <label className="pnl-field">
          <span>Libros · Descripción SEO</span>
          <textarea
            name="booksSeoDescription"
            defaultValue={initial.seo.booksDescription}
            maxLength={siteSeoDescriptionMax}
            rows={2}
            placeholder="Libros de ilustración de autoría: edición completa y tomos individuales en PDF."
            className="pnl-books__textarea"
          />
        </label>
        <label className="pnl-field">
          <span>Recursos · Descripción SEO</span>
          <textarea
            name="resourcesSeoDescription"
            defaultValue={initial.seo.resourcesDescription}
            maxLength={siteSeoDescriptionMax}
            rows={2}
            placeholder="Notas, guías y archivos descargables. Artículos con texto, imágenes y PDFs."
            className="pnl-books__textarea"
          />
        </label>

        <h3 className="pnl-subtitle">Enlaces de las secciones (URLs limpias)</h3>
        <p className="pnl-hint">
          Link directo de cada sección de la home. Se usa en el menú, el
          footer, los botones y la ficha de los libros. Escribí solo letras,
          números y guiones (sin #): por ejemplo, <code>novedades</code> arma{" "}
          <code>/#novedades</code>. Si cambiás un enlace, los links viejos
          siguen llevando a la sección.
        </p>
        <div className="pnl-settings__grid">
          {homeSectionIds.map((id) => (
            <label className="pnl-field" key={id}>
              <span>{homeSectionNames[id]}</span>
              <span className="pnl-slug">
                <span aria-hidden="true" className="pnl-slug__prefix">/#</span>
                <input
                  name={`anchor-${id}`}
                  defaultValue={initial.sectionAnchors[id]}
                  maxLength={homeSectionAnchorMax}
                  spellCheck={false}
                  autoCapitalize="none"
                  autoCorrect="off"
                  placeholder={initial.sectionAnchors[id]}
                />
              </span>
            </label>
          ))}
        </div>

        <h3 className="pnl-subtitle">Menú del sitio</h3>
        <p className="pnl-hint">
          Los destinos usan los enlaces de secciones configurados arriba y el
          ítem de contacto abre WhatsApp. Cambiá acá las palabras si renombrás
          una sección; se usan en la home y en las fichas de libros.
        </p>
        <div className="pnl-settings__grid">
          {siteMenuItemIds.flatMap((id) => {
            const name = siteMenuSectionNames[id];
            const item = initial.menu[id];
            return [
              <label className="pnl-field" key={`${id}-es`}>
                <span>{name} (ES)</span>
                <input
                  name={`menu-${id}-label`}
                  defaultValue={item.label}
                  maxLength={60}
                />
              </label>,
              <label className="pnl-field" key={`${id}-en`}>
                <span>{name} (EN)</span>
                <input
                  name={`menu-${id}-labelEn`}
                  defaultValue={item.labelEn}
                  maxLength={60}
                />
              </label>,
            ];
          })}
        </div>

        <h3 className="pnl-subtitle">WhatsApp</h3>
        <div className="pnl-settings__row">
          <label className="pnl-field">
            <span>Número de WhatsApp</span>
            <input
              name="whatsappPhone"
              type="tel"
              inputMode="tel"
              defaultValue={initial.whatsappPhone}
              placeholder="5491112345678"
              maxLength={20}
              spellCheck={false}
            />
          </label>
          <p className="pnl-hint">
            Solo dígitos, con código de país. Ej.: 5491123456789. Se usa en la
            solapa lateral y en el ítem de WhatsApp del menú.
          </p>
        </div>

        <h3 className="pnl-subtitle">Barra del menú</h3>
        <div className="pnl-settings__row">
          <label className="pnl-field pnl-settings__color">
            <span>Color de la barra</span>
            <input
              type="color"
              name="menuBarColor"
              defaultValue={initial.menuBarColor}
            />
          </label>
          <p className="pnl-hint">
            Es la lengüeta vertical del borde derecho. Elegí un color oscuro
            para que el icono blanco se lea bien.
          </p>
        </div>

        <h3 className="pnl-subtitle">Títulos de sección</h3>
        <div className="pnl-settings__grid">
          <label className="pnl-field">
            <span>Novedades</span>
            <input name="novedadesTitle" defaultValue={initial.novedades.title} />
          </label>
          <label className="pnl-field">
            <span>Libros</span>
            <input name="librosTitle" defaultValue={initial.libros.title} />
          </label>
          <label className="pnl-field">
            <span>Videos exclusivos</span>
            <input name="videosTitle" defaultValue={initial.videos.title} />
          </label>
          <label className="pnl-field">
            <span>Videos · subtítulo</span>
            <input
              name="videosSubtitle"
              defaultValue={initial.videos.subtitle}
            />
          </label>
          <label className="pnl-field">
            <span>Videos · texto destacado</span>
            <input
              name="videosHighlight"
              defaultValue={initial.videos.highlight}
            />
          </label>
        </div>

        <h3 className="pnl-subtitle">Títulos en inglés</h3>
        <p className="pnl-hint">
          Completá también la versión en inglés de cada texto. Si no, el sitio
          usa el valor por defecto en inglés.
        </p>
        <div className="pnl-settings__grid">
          <label className="pnl-field">
            <span>Novedades (EN)</span>
            <input
              name="novedadesTitleEn"
              defaultValue={initial.novedades.titleEn}
            />
          </label>
          <label className="pnl-field">
            <span>Libros (EN)</span>
            <input name="librosTitleEn" defaultValue={initial.libros.titleEn} />
          </label>
          <label className="pnl-field">
            <span>Videos (EN)</span>
            <input name="videosTitleEn" defaultValue={initial.videos.titleEn} />
          </label>
          <label className="pnl-field">
            <span>Videos · subtítulo (EN)</span>
            <input
              name="videosSubtitleEn"
              defaultValue={initial.videos.subtitleEn}
            />
          </label>
          <label className="pnl-field">
            <span>Videos · texto destacado (EN)</span>
            <input
              name="videosHighlightEn"
              defaultValue={initial.videos.highlightEn}
            />
          </label>
        </div>

        <h3 className="pnl-subtitle">Videos — botón MÁS</h3>
        <p className="pnl-hint">
          Cambiá el destino del botón MÁS de la sección Videos. Podés usar un
          link externo (https://…) o una ruta interna (/recursos). Si lo dejás
          vacío, el botón no se muestra.
        </p>
        <div className="pnl-settings__grid">
          <label className="pnl-field">
            <span>Texto del botón (ES)</span>
            <input
              name="videosCtaLabel"
              defaultValue={initial.videos.ctaLabel}
              maxLength={80}
            />
          </label>
          <label className="pnl-field">
            <span>Texto del botón (EN)</span>
            <input
              name="videosCtaLabelEn"
              defaultValue={initial.videos.ctaLabelEn}
              maxLength={80}
            />
          </label>
          <label className="pnl-field">
            <span>Enlace del botón</span>
            <input
              name="videosCtaHref"
              defaultValue={initial.videos.ctaHref}
              placeholder="https://… o /ruta"
              maxLength={1000}
              spellCheck={false}
            />
          </label>
        </div>

        <h3 className="pnl-subtitle">Fondos de sección</h3>
        <div className="pnl-settings__grid">
          <label className="pnl-field pnl-settings__color">
            <span>Color de Novedades</span>
            <input
              type="color"
              name="novedadesBackground"
              defaultValue={initial.novedades.background || "#ffffff"}
            />
          </label>
          <label className="pnl-field pnl-settings__color">
            <span>Color de Videos</span>
            <input
              type="color"
              name="videosBackground"
              defaultValue={initial.videos.background || "#000000"}
            />
          </label>
          <label className="pnl-field pnl-settings__color">
            <span>Color de Libros</span>
            <input
              type="color"
              name="librosBackground"
              defaultValue={initial.libros.background || "#000000"}
            />
          </label>
          <label className="pnl-field pnl-settings__color">
            <span>Color de Sobre mí</span>
            <input
              type="color"
              name="aboutBackground"
              defaultValue={initial.about.background || "#000000"}
            />
          </label>
        </div>
        <p className="pnl-hint">
          El color se aplica si no hay una imagen de fondo cargada abajo.
        </p>

        <h3 className="pnl-subtitle">Colores de títulos y textos</h3>
        <p className="pnl-hint">
          Si ponés un fondo claro y el texto no se lee, destildá “Automático” y
          elegí el color. En automático se usa blanco o negro según el fondo.
        </p>

        <ColorRow
          title="Novedades"
          autoName="novedadesColorsAuto"
          auto={!initial.novedades.titleColor}
          fields={[
            {
              label: "Título",
              name: "novedadesTitleColor",
              value: initial.novedades.titleColor,
              fallback: autoTextColor(initial.novedades.background, {
                fallbackBackground: "#ffffff",
                dark: "#f5f5f7",
                light: "#000000",
              }),
            },
          ]}
        />

        <ColorRow
          title="Videos"
          autoName="videosColorsAuto"
          auto={
            !initial.videos.titleColor && !initial.videos.textColor
          }
          fields={[
            {
              label: "Título",
              name: "videosTitleColor",
              value: initial.videos.titleColor,
              fallback: autoTextColor(initial.videos.background, {
                fallbackBackground: "#2b2b2f",
                dark: "#ffffff",
                light: "#101114",
              }),
            },
            {
              label: "Textos",
              name: "videosTextColor",
              value: initial.videos.textColor,
              fallback: autoTextColor(initial.videos.background, {
                fallbackBackground: "#2b2b2f",
                dark: "#ffffff",
                light: "#101114",
              }),
            },
          ]}
        />

        <ColorRow
          title="Libros"
          autoName="librosColorsAuto"
          auto={
            !initial.libros.titleColor && !initial.libros.textColor
          }
          fields={[
            {
              label: "Título",
              name: "librosTitleColor",
              value: initial.libros.titleColor,
              fallback: autoTextColor(initial.libros.background, {
                fallbackBackground: "#1e1e22",
                dark: "#ffffff",
                light: "#101114",
              }),
            },
            {
              label: "Textos",
              name: "librosTextColor",
              value: initial.libros.textColor,
              fallback: autoTextColor(initial.libros.background, {
                fallbackBackground: "#1e1e22",
                dark: "#b9bcc2",
                light: "#3f444b",
              }),
            },
          ]}
        />

        <ColorRow
          title="Sobre mí"
          autoName="aboutColorsAuto"
          auto={!initial.about.titleColor && !initial.about.textColor}
          fields={[
            {
              label: "Título",
              name: "aboutTitleColor",
              value: initial.about.titleColor,
              fallback: autoTextColor(initial.about.background, {
                dark: "#f5f5f7",
                light: "#101114",
              }),
            },
            {
              label: "Textos",
              name: "aboutTextColor",
              value: initial.about.textColor,
              fallback: autoTextColor(initial.about.background, {
                dark: "#f5f5f7",
                light: "#101114",
              }),
            },
          ]}
        />

        <h3 className="pnl-subtitle">Sobre mí / sección final</h3>
        <div className="pnl-settings__grid">
          <label className="pnl-field">
            <span>Tipo de contenido</span>
            <select name="aboutMode" defaultValue={initial.about.mode}>
              <option value="video">Video a todo el ancho</option>
              <option value="carousel">Carrusel de imágenes</option>
            </select>
          </label>
          <label className="pnl-field">
            <span>Rótulo</span>
            <input name="aboutEyebrow" defaultValue={initial.about.eyebrow} />
          </label>
          <label className="pnl-field">
            <span>Título</span>
            <input name="aboutTitle" defaultValue={initial.about.title} />
          </label>
          <label className="pnl-field">
            <span>Subtítulo</span>
            <input name="aboutSubtitle" defaultValue={initial.about.subtitle} />
          </label>
          <label className="pnl-field">
            <span>Botón</span>
            <input name="aboutCtaLabel" defaultValue={initial.about.ctaLabel} />
          </label>
          <label className="pnl-field">
            <span>Enlace del botón</span>
            <input
              name="aboutCtaHref"
              defaultValue={initial.about.ctaHref}
              spellCheck={false}
            />
          </label>
          <label className="pnl-field">
            <span>Video (YouTube o MP4/WebM)</span>
            <input
              name="aboutVideoUrl"
              defaultValue={initial.about.videoUrl}
              spellCheck={false}
            />
          </label>
          <label className="pnl-field">
            <span>Imagen de portada del video (opcional)</span>
            <input
              name="aboutPosterUrl"
              defaultValue={initial.about.posterUrl}
              spellCheck={false}
            />
          </label>
        </div>

        <h3 className="pnl-subtitle">Sobre mí en inglés</h3>
        <div className="pnl-settings__grid">
          <label className="pnl-field">
            <span>Rótulo (EN)</span>
            <input name="aboutEyebrowEn" defaultValue={initial.about.eyebrowEn} />
          </label>
          <label className="pnl-field">
            <span>Título (EN)</span>
            <input name="aboutTitleEn" defaultValue={initial.about.titleEn} />
          </label>
          <label className="pnl-field">
            <span>Subtítulo (EN)</span>
            <input
              name="aboutSubtitleEn"
              defaultValue={initial.about.subtitleEn}
            />
          </label>
          <label className="pnl-field">
            <span>Botón (EN)</span>
            <input
              name="aboutCtaLabelEn"
              defaultValue={initial.about.ctaLabelEn}
            />
          </label>
        </div>

        <label className="pnl-field">
          <span>Texto pequeño (ES)</span>
          <textarea
            name="aboutText"
            defaultValue={initial.about.text}
            rows={4}
            className="pnl-books__textarea"
          />
        </label>
        <label className="pnl-field">
          <span>Texto pequeño (EN)</span>
          <textarea
            name="aboutTextEn"
            defaultValue={initial.about.textEn}
            rows={4}
            className="pnl-books__textarea"
          />
        </label>

        <h3 className="pnl-subtitle">Texto debajo del logo (portada)</h3>
        <p className="pnl-hint">
          Aparece en la columna izquierda, debajo del logo redondo y antes de
          los botones negros. Escribí una bio o subtítulo breve; si queda vacío
          se reserva un espacio breve sin mostrar texto.
        </p>
        <div className="pnl-settings__grid">
          <label className="pnl-field">
            <span>Texto breve (ES)</span>
            <textarea
              name="heroTagline"
              defaultValue={initial.heroTagline}
              maxLength={siteHeroTaglineMax}
              rows={3}
              placeholder="Ilustrador y autor — Guías digitales para aprender a dibujar figura humana, anatomía y rostro paso a paso"
              className="pnl-books__textarea"
            />
          </label>
          <label className="pnl-field">
            <span>Texto breve (EN)</span>
            <textarea
              name="heroTaglineEn"
              defaultValue={initial.heroTaglineEn}
              maxLength={siteHeroTaglineMax}
              rows={3}
              placeholder="Illustrator and author — Digital guides to learn figure drawing, anatomy and portraits step by step"
              className="pnl-books__textarea"
            />
          </label>
        </div>

        <h3 className="pnl-subtitle">Botones del header</h3>
        <p className="pnl-hint">
          Texto y destino de los tres botones negros de la portada. Podés
          usar un enlace externo (https://…), una ruta interna (/recursos) o
          una sección de la home (#libros).
        </p>
        <div className="pnl-settings__header-links">
          {[
            {
              key: "Instagram",
              title: "Botón 1 · Instagram por defecto",
              item: initial.headerButtons.instagram,
              placeholder: "https://www.instagram.com/...",
            },
            {
              key: "Tiktok",
              title: "Botón 2 · TikTok por defecto",
              item: initial.headerButtons.tiktok,
              placeholder: "https://www.tiktok.com/@...",
            },
            {
              key: "Books",
              title: "Botón 3 · Libros por defecto",
              item: initial.headerButtons.books,
              placeholder: "#libros, /recursos o https://…",
            },
          ].map((button) => (
            <fieldset className="pnl-settings__header-link" key={button.key}>
              <legend>{button.title}</legend>
              <div className="pnl-two">
                <label className="pnl-field">
                  <span>Texto · ES</span>
                  <input
                    name={`header${button.key}Label`}
                    defaultValue={button.item.label}
                    maxLength={60}
                  />
                </label>
                <label className="pnl-field">
                  <span>Texto · EN</span>
                  <input
                    name={`header${button.key}LabelEn`}
                    defaultValue={button.item.labelEn}
                    maxLength={60}
                  />
                </label>
              </div>
              <div className="pnl-settings__social-row">
                <label className="pnl-field">
                  <span>Enlace</span>
                  <input
                    name={`header${button.key}Href`}
                    defaultValue={button.item.href}
                    placeholder={button.placeholder}
                    maxLength={1000}
                    spellCheck={false}
                  />
                </label>
                <label className="pnl-settings__toggle">
                  <input
                    type="checkbox"
                    name={`header${button.key}Enabled`}
                    defaultChecked={button.item.enabled}
                  />
                  <span>Mostrar</span>
                </label>
              </div>
            </fieldset>
          ))}
        </div>

        <h3 className="pnl-subtitle">Redes sociales (header y footer)</h3>
        <p className="pnl-hint">
          Pegá el link de cada red. Instagram y TikTok también se usan en los
          botones del header; el botón LIBROS baja a la sección de libros. Si
          desactivás una red, solo se oculta del footer.
        </p>
        <div className="pnl-settings__social">
          {[
            {
              id: "instagram",
              label: "Instagram",
              field: "Instagram",
              href: initial.social.instagram.href,
              enabled: initial.social.instagram.enabled,
              placeholder: "https://instagram.com/...",
            },
            {
              id: "x",
              label: "X",
              field: "X",
              href: initial.social.x.href,
              enabled: initial.social.x.enabled,
              placeholder: "https://x.com/...",
            },
            {
              id: "tiktok",
              label: "TikTok",
              field: "Tiktok",
              href: initial.social.tiktok.href,
              enabled: initial.social.tiktok.enabled,
              placeholder: "https://www.tiktok.com/@...",
            },
          ].map((social) => (
            <div className="pnl-settings__social-row" key={social.id}>
              <label className="pnl-field">
                <span>{social.label}</span>
                <input
                  name={`social${social.field}Href`}
                  defaultValue={social.href}
                  placeholder={social.placeholder}
                  maxLength={1000}
                  spellCheck={false}
                />
              </label>
              <label className="pnl-settings__toggle">
                <input
                  type="checkbox"
                  name={`social${social.field}Enabled`}
                  defaultChecked={social.enabled}
                />
                <span>Mostrar</span>
              </label>
            </div>
          ))}
        </div>

        <span className="pnl-media__label">Otras redes</span>
        <p className="pnl-hint">
          Sumá YouTube, Facebook, Behance, ArtStation u otra red. Elegí el ícono
          o dejá “Automático” para que lo detecte desde el enlace. Si no lo
          reconoce, muestra la inicial. Máximo 8.
        </p>
        <SocialCustomEditor initial={initial.social.custom} />

        <div className="pnl-settings__actions">
          <button
            type="submit"
            className="pnl-btn pnl-btn--solid"
            disabled={saving}
          >
            {saving ? "Guardando…" : "Guardar configuración"}
          </button>
          {notice ? (
            <p className={`pnl-notice pnl-notice--${notice.tone}`} role="status">
              {notice.text}
            </p>
          ) : null}
        </div>
      </form>

      <h3 className="pnl-subtitle">Favicon</h3>
      <p className="pnl-hint">
        Es el icono que aparece en la pestaña del navegador, en favoritos y al
        guardar el sitio en el celular. Se usa la misma imagen para todos los
        dispositivos.
      </p>
      <div className="pnl-favicon-uploader">
        <FaviconUploader
          version={mediaVersions.favicon}
          ready={mediaReady}
        />
      </div>

      <h3 className="pnl-subtitle">Logos de marca</h3>
      <p className="pnl-hint">
        El logo de letras se usa en el hero y en el footer; el redondo va debajo
        en el hero. Subí PNG con transparencia. El de letras se muestra en negro
        en el hero y en blanco en el footer. Recomendado: letras 744 × 271 px y
        redondo 1000 × 1000 px.
      </p>
      <div className="pnl-settings__media-grid pnl-settings__media-grid--wide">
        {([siteMediaKeys.logos.letters, siteMediaKeys.logos.round] as const).map(
          (key) => (
            <MediaSlot
              key={key}
              mediaKey={key}
              label={siteMediaLabels[key]}
              version={mediaVersions[key]}
              wide
              contain
              hasFallback
            />
          ),
        )}
      </div>

      <h3 className="pnl-subtitle">Imágenes del menú</h3>
      <p className="pnl-hint">
        Se elige una al azar cada vez que se abre el menú. Recomendado: PNG
        transparente de 1000 × 1500 px (2:3).
      </p>
      <div className="pnl-settings__media-grid">
        {siteMediaKeys.menu.map((key) => (
          <MediaSlot
            key={key}
            mediaKey={key}
            label={siteMediaLabels[key]}
            version={mediaVersions[key]}
            hasFallback
          />
        ))}
      </div>

      <h3 className="pnl-subtitle">Fondos de las secciones</h3>
      <p className="pnl-hint">
        Si subís una imagen, reemplaza el color de la sección. Recomendado:
        1920 × 1080 px (16:9), WebP o JPG.
      </p>
      <div className="pnl-settings__media-grid pnl-settings__media-grid--wide">
        {Object.values(siteMediaKeys.background).map((key) => (
          <MediaSlot
            key={key}
            mediaKey={key}
            label={siteMediaLabels[key]}
            version={mediaVersions[key]}
            wide
          />
        ))}
      </div>

      <h3 className="pnl-subtitle">Carrusel de Sobre mí</h3>
      <p className="pnl-hint">
        Solo se usa cuando elegís “Carrusel de imágenes”. Recomendado:
        1600 × 1000 px (16:10), WebP o JPG.
      </p>
      <div className="pnl-settings__media-grid pnl-settings__media-grid--wide">
        {siteMediaKeys.about.map((key) => (
          <MediaSlot
            key={key}
            mediaKey={key}
            label={siteMediaLabels[key]}
            version={mediaVersions[key]}
            wide
          />
        ))}
      </div>

      <h3 className="pnl-subtitle">Banners del footer</h3>
      <p className="pnl-hint">
        Imagen ideal: {footerBannerSize} · proporción {footerBannerRatio}, WebP
        o JPG. Se muestra con recorte fijo: si subís otra proporción, se recorta
        para llenar el banner sin deformarse ni agrandar el footer. Cada tarjeta
        tiene su propio enlace; si lo dejás vacío, el banner no es clickeable.
      </p>
      <div className="pnl-settings__media-grid pnl-settings__media-grid--wide">
        {siteMediaKeys.footer.map((key) => (
          <MediaSlot
            key={key}
            mediaKey={key}
            label={siteMediaLabels[key]}
            version={mediaVersions[key]}
            banner
            hasFallback
            href={
              key === "footer-1"
                ? initial.footer.banner1Href
                : initial.footer.banner2Href
            }
          />
        ))}
      </div>
    </>
  );
}
