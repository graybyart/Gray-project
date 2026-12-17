"use client";

import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Eraser,
  FileText,
  Heading2,
  Heading3,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Strikethrough,
  Trash2,
  Underline,
  Undo2,
} from "lucide-react";
import { EditorContent, useEditor } from "@tiptap/react";
import Image from "@tiptap/extension-image";
import Highlight from "@tiptap/extension-highlight";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import {
  useCallback,
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  formatResourceDate,
  formatResourceSize,
  resourceAttachmentMax,
  resourceExcerptMax,
  resourceFileLabel,
  resourceFileMaxBytes,
  resourceImageMaxBytes,
  resourceSeoDescriptionMax,
  resourceSeoTitleMax,
  resourceSlugFromTitle,
  resourceSlugMax,
  resourceTitleMax,
  type ResourceAttachment,
  type ResourceRecord,
} from "@/content/resources";
import { resourcePath } from "@/lib/routes";
import { saveResource, uploadResourceAsset } from "./actions";
import { SlugField } from "./slug-field";
import "@/app/(site)/recursos/recursos.css";
import "./resource-editor.css";

type Notice = { tone: "ok" | "error"; text: string } | null;

type Props = {
  initial: ResourceRecord | null;
  onSaved: (record: ResourceRecord) => void;
  onCancel: () => void;
};

const HIGHLIGHTS = [
  { name: "Amarillo", color: "#fcf6bd" },
  { name: "Coral", color: "#ffd2cf" },
  { name: "Cielo", color: "#cfe8f3" },
  { name: "Verde", color: "#c9f2df" },
  { name: "Crema", color: "#f5f2eb" },
];

function ToolButton({
  label,
  active,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`re-tool${active ? " is-active" : ""}`}
      onClick={onClick}
      onMouseDown={(event) => event.preventDefault()}
      disabled={disabled}
      aria-label={label}
      title={label}
      aria-pressed={active}
    >
      {children}
    </button>
  );
}

export function ResourceEditor({ initial, onSaved, onCancel }: Props) {
  const coverInputId = useId();
  const imageInputId = useId();
  const pdfInputId = useId();
  const excerptId = useId();

  const coverInput = useRef<HTMLInputElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const attachInput = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [seoTitle, setSeoTitle] = useState(initial?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(
    initial?.seoDescription ?? "",
  );
  const [excerpt, setExcerpt] = useState(initial?.excerpt ?? "");
  const [published, setPublished] = useState(initial?.published ?? true);
  const [coverUrl, setCoverUrl] = useState(initial?.coverUrl ?? "");
  const [keepCover, setKeepCover] = useState(Boolean(initial?.hasCover));
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string>("");
  const [attachments, setAttachments] = useState<ResourceAttachment[]>(
    initial?.attachments ?? [],
  );
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const [notice, setNotice] = useState<Notice>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<"image" | "file" | null>(null);
  const [saved, setSaved] = useState<{ id: number; slug: string } | null>(
    initial ? { id: initial.id, slug: initial.slug } : null,
  );

  const [, bump] = useReducer((n: number) => n + 1, 0);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
        },
      }),
      Highlight.configure({ multicolor: true }),
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Image.configure({ inline: false, allowBase64: false }),
    ],
    content: initial?.body ?? "",
    editorProps: {
      attributes: { class: "re-editor__content rec-prose", spellcheck: "true" },
    },
  });

  useEffect(() => {
    if (!editor) return;
    const update = () => bump();
    editor.on("transaction", update);
    editor.on("selectionUpdate", update);
    return () => {
      editor.off("transaction", update);
      editor.off("selectionUpdate", update);
    };
  }, [editor]);

  useEffect(() => {
    return () => {
      if (coverPreview) URL.revokeObjectURL(coverPreview);
    };
  }, [coverPreview]);

  const onTitle = (value: string) => {
    setTitle(value);
    if (!slugTouched) setSlug(resourceSlugFromTitle(value));
  };

  const onCoverFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > resourceImageMaxBytes) {
      setNotice({ tone: "error", text: "La portada supera 8 MB." });
      return;
    }
    setCoverFile(file);
    setKeepCover(true);
    setCoverPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
    setNotice(null);
  };

  const clearCover = () => {
    setCoverFile(null);
    setCoverPreview((current) => {
      if (current) URL.revokeObjectURL(current);
      return "";
    });
    setCoverUrl("");
    setKeepCover(false);
    if (coverInput.current) coverInput.current.value = "";
    setNotice(null);
  };

  const uploadAsset = useCallback(async (file: File) => {
    const data = new FormData();
    data.set("file", file);
    const result = await uploadResourceAsset(data);
    if (!result.ok) {
      setNotice({ tone: "error", text: result.message });
      return null;
    }
    return result.asset;
  }, []);

  const onInsertImage = async (file: File | undefined) => {
    if (!file || !editor) return;
    setUploading("image");
    setNotice(null);
    const asset = await uploadAsset(file);
    setUploading(null);
    if (!asset) return;
    editor
      .chain()
      .focus()
      .setImage({ src: asset.url || `/api/resource-asset/${asset.assetId}`, alt: "" })
      .run();
    if (imageInput.current) imageInput.current.value = "";
  };

  const onAttachFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files);
    let room = resourceAttachmentMax - attachments.length;
    if (room <= 0) {
      setNotice({
        tone: "error",
        text: `Máximo ${resourceAttachmentMax} adjuntos.`,
      });
      return;
    }

    setUploading("file");
    setNotice(null);
    let added = 0;
    let firstError = "";

    for (const file of list) {
      if (room <= 0) break;
      if (file.size > resourceFileMaxBytes) {
        firstError = `«${file.name}» supera 30 MB.`;
        continue;
      }
      const asset = await uploadAsset(file);
      if (!asset) break;
      setAttachments((current) => [
        ...current,
        {
          assetId: asset.assetId,
          filename: asset.filename,
          contentType: asset.contentType,
          size: asset.size,
        },
      ]);
      added += 1;
      room -= 1;
    }

    setUploading(null);
    if (attachInput.current) attachInput.current.value = "";

    if (added > 0) {
      setNotice({
        tone: "ok",
        text:
          added === 1
            ? "Archivo adjuntado. Guardá los cambios para publicarlo."
            : `${added} archivos adjuntados. Guardá los cambios para publicarlos.`,
      });
    } else if (firstError) {
      setNotice({ tone: "error", text: firstError });
    }
  };

  const onLink = () => {
    if (!editor) return;
    const previous = (editor.getAttributes("link").href as string) ?? "";
    const url = window.prompt(
      "Enlace (https://…, /ruta o mailto:). Vacío para quitarlo.",
      previous,
    );
    if (url === null) return;
    const value = url.trim();
    if (!value) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor
      .chain()
      .focus()
      .extendMarkRange("link")
      .setLink({ href: value })
      .run();
  };

  const onSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editor) return;
    if (!title.trim()) {
      setNotice({ tone: "error", text: "Escribe un título." });
      return;
    }

    setSaving(true);
    setNotice(null);

    const data = new FormData();
    data.set("id", saved ? String(saved.id) : "");
    data.set("title", title);
    data.set("slug", slug || resourceSlugFromTitle(title));
    data.set("seoTitle", seoTitle);
    data.set("seoDescription", seoDescription);
    data.set("excerpt", excerpt);
    data.set("body", editor.getHTML());
    data.set("coverUrl", coverUrl);
    data.set("keepCover", keepCover ? "1" : "0");
    data.set("published", published ? "1" : "0");
    data.set("attachments", JSON.stringify(attachments));
    if (coverFile) data.set("cover", coverFile);

    const result = await saveResource(data);
    setSaving(false);

    if (!result.ok) {
      setNotice({ tone: "error", text: result.message });
      return;
    }

    const now = new Date().toISOString();
    setSaved({ id: result.id, slug: result.slug });
    setSlug(result.slug);
    setSlugTouched(true);
    if (coverFile && coverInput.current) coverInput.current.value = "";
    setCoverFile(null);
    const nextCoverUrl = result.coverUrl ?? "";
    const nextHasCover = result.hasCover ?? Boolean(coverFile);
    setKeepCover(nextHasCover);
    if (nextCoverUrl) setCoverUrl(nextCoverUrl);
    if (coverPreview) {
      URL.revokeObjectURL(coverPreview);
      setCoverPreview("");
    }
    setNotice({ tone: "ok", text: "Recurso guardado." });

    onSaved({
      id: result.id,
      slug: result.slug,
      title: title.trim(),
      seoTitle: seoTitle.trim(),
      seoDescription: seoDescription.trim(),
      excerpt: excerpt.trim(),
      body: editor.getHTML(),
      coverUrl: nextCoverUrl,
      hasCover: nextHasCover,
      attachments,
      published,
      publishedAt: initial?.publishedAt || now,
      updatedAt: now,
    });
  };

  const previewCover = coverPreview
    ? coverPreview
    : coverUrl
      ? coverUrl
      : initial?.hasCover
        ? `/api/resource-cover/${initial.id}?v=${encodeURIComponent(initial.updatedAt)}`
        : "";

  return (
    <div className="re">
      <div className="re__head">
        <div>
          <p className="pnl-kicker">
            {initial ? "Editar recurso" : "Nuevo recurso"}
          </p>
          <h2 className="re__title">
            {initial ? title || "Recurso" : "Escribir un recurso"}
          </h2>
        </div>
        <button type="button" className="pnl-btn pnl-btn--ghost" onClick={onCancel}>
          ← Volver a la lista
        </button>
      </div>

      <div className="re__tabs" role="tablist" aria-label="Modo">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "edit"}
          className="re__tab"
          onClick={() => setTab("edit")}
        >
          Editar
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "preview"}
          className="re__tab"
          onClick={() => setTab("preview")}
        >
          Vista previa
        </button>
        {saved ? (
          <a
            className="re__site-link"
            href={resourcePath(saved.slug)}
            target="_blank"
            rel="noopener noreferrer"
          >
            Ver en el sitio ↗
          </a>
        ) : null}
      </div>

      {tab === "preview" ? (
        <div className="re-preview">
          <article className="rec-article">
            <header className="rec-article__head" style={{ marginTop: 0 }}>
              <time className="rec-article__date">
                {formatResourceDate(new Date().toISOString(), "es")}
              </time>
              <h1 className="rec-article__title">{title || "Título del recurso"}</h1>
              {excerpt ? (
                <p className="rec-article__excerpt">{excerpt}</p>
              ) : null}
            </header>
            {previewCover ? (
              <figure className="rec-article__cover">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewCover} alt="" />
              </figure>
            ) : null}
            <div
              className="rec-prose"
              dangerouslySetInnerHTML={{
                __html: editor?.getHTML() || "<p>Sin texto todavía.</p>",
              }}
            />
            {attachments.length > 0 ? (
              <section className="rec-files">
                <h2 className="rec-files__title">Adjuntos</h2>
                <ul className="rec-files__list">
                  {attachments.map((file) => (
                    <li key={file.assetId}>
                      <span className="rec-file">
                        <span className="rec-file__icon" aria-hidden="true">
                          {resourceFileLabel(file.filename, file.contentType)}
                        </span>
                        <span className="rec-file__body">
                          <span className="rec-file__name">{file.filename}</span>
                          <span className="rec-file__meta">
                            {formatResourceSize(file.size)}
                          </span>
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </article>
        </div>
      ) : (
        <form className="re-form" onSubmit={onSave}>
          <div className="re-grid">
            <label className="pnl-field re-span-2">
              <span>Título</span>
              <input
                value={title}
                onChange={(event) => onTitle(event.target.value)}
                maxLength={resourceTitleMax}
                placeholder="Ej. Cómo preparar un portfolio"
                required
              />
            </label>

            <SlugField
              className="re-span-2"
              prefix="/recursos/"
              value={slug}
              onChange={(value) => {
                setSlugTouched(true);
                setSlug(value);
              }}
              placeholder="mi-recurso"
              maxLength={resourceSlugMax}
              hint="Se genera desde el título si lo dejás vacío. Solo letras, números y guiones."
            />

            <label className="pnl-field re-span-2" htmlFor={excerptId}>
              <span>Resumen (opcional)</span>
              <textarea
                id={excerptId}
                className="re-textarea"
                value={excerpt}
                onChange={(event) => setExcerpt(event.target.value)}
                maxLength={resourceExcerptMax}
                rows={2}
                placeholder="Una o dos líneas que se ven en la tarjeta."
              />
            </label>

            <label className="pnl-field re-span-2">
              <span>Título SEO</span>
              <input
                value={seoTitle}
                onChange={(event) => setSeoTitle(event.target.value)}
                maxLength={resourceSeoTitleMax}
                placeholder="Si lo dejás vacío, se usa el título del recurso"
              />
            </label>

            <label className="pnl-field re-span-2">
              <span>Descripción SEO</span>
              <textarea
                className="re-textarea"
                value={seoDescription}
                onChange={(event) => setSeoDescription(event.target.value)}
                maxLength={resourceSeoDescriptionMax}
                rows={2}
                placeholder="Si la dejás vacía, se usa el resumen del recurso"
              />
            </label>
            <p className="pnl-hint re-span-2">
              Así aparece esta página en Google. Recomendado: título hasta 60
              caracteres y descripción hasta 155.
            </p>
          </div>

          <section className="re-cover">
            <div className="re-cover__head">
              <p className="pnl-kicker">Imagen de portada</p>
              <p className="pnl-hint">
                1600 × 1000 px (16:10) recomendado · JPG, PNG o WebP hasta 8 MB.
              </p>
            </div>

            <div className="re-cover__box">
              {previewCover ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={previewCover} alt="" />
                  <button
                    type="button"
                    className="pnl-btn pnl-btn--ghost pnl-btn--small"
                    onClick={clearCover}
                  >
                    Quitar portada
                  </button>
                </>
              ) : (
                <span className="re-cover__empty">Sin portada</span>
              )}
            </div>

            <div className="re-cover__fields">
              <label className="pnl-file" htmlFor={coverInputId}>
                <span>Subir imagen</span>
                <input
                  ref={coverInput}
                  id={coverInputId}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => onCoverFile(event.target.files?.[0])}
                />
              </label>

              <label className="pnl-field">
                <span>o URL de la imagen</span>
                <input
                  value={coverUrl}
                  onChange={(event) => {
                    setCoverUrl(event.target.value);
                    setKeepCover(false);
                  }}
                  placeholder="https://… o /media/…"
                  spellCheck={false}
                />
              </label>
            </div>
          </section>

          <section className="re-body">
            <p className="pnl-kicker">Texto del recurso</p>

            <details className="re-guide">
              <summary>Guía rápida de imágenes</summary>
              <ul>
                <li>
                  <strong>Portada:</strong> 1600 × 1000 px (16:10). Mínimo
                  1200 × 750. Ideal menos de 500 KB.
                </li>
                <li>
                  <strong>Imágenes dentro del texto:</strong> 1600 px de ancho
                  (16:9 o 16:10). Se muestran a todo el ancho del artículo, unos
                  800 px.
                </li>
                <li>
                  <strong>Verticales o cuadradas:</strong> mejor 4:5 u 1:1. Las
                  9:16 quedan muy altas en el artículo.
                </li>
                <li>
                  <strong>Formato:</strong> WebP primero, después JPG. PNG solo
                  para capturas con texto.
                </li>
                <li>
                  <strong>Nombres:</strong> sin espacios ni acentos (ej.
                  paleta-colores.webp).
                </li>
              </ul>
            </details>

            <div className="re-toolbar" role="toolbar" aria-label="Formato">
              <ToolButton
                label="Negrita"
                active={editor?.isActive("bold")}
                onClick={() => editor?.chain().focus().toggleBold().run()}
              >
                <Bold size={15} />
              </ToolButton>
              <ToolButton
                label="Cursiva"
                active={editor?.isActive("italic")}
                onClick={() => editor?.chain().focus().toggleItalic().run()}
              >
                <Italic size={15} />
              </ToolButton>
              <ToolButton
                label="Subrayado"
                active={editor?.isActive("underline")}
                onClick={() => editor?.chain().focus().toggleUnderline().run()}
              >
                <Underline size={15} />
              </ToolButton>
              <ToolButton
                label="Tachado"
                active={editor?.isActive("strike")}
                onClick={() => editor?.chain().focus().toggleStrike().run()}
              >
                <Strikethrough size={15} />
              </ToolButton>
              <ToolButton
                label="Código en línea"
                active={editor?.isActive("code")}
                onClick={() => editor?.chain().focus().toggleCode().run()}
              >
                <Code size={15} />
              </ToolButton>

              <span className="re-toolbar__sep" aria-hidden="true" />

              <ToolButton
                label="Título 2"
                active={editor?.isActive("heading", { level: 2 })}
                onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
              >
                <Heading2 size={15} />
              </ToolButton>
              <ToolButton
                label="Título 3"
                active={editor?.isActive("heading", { level: 3 })}
                onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
              >
                <Heading3 size={15} />
              </ToolButton>

              <span className="re-toolbar__sep" aria-hidden="true" />

              <ToolButton
                label="Lista"
                active={editor?.isActive("bulletList")}
                onClick={() => editor?.chain().focus().toggleBulletList().run()}
              >
                <List size={15} />
              </ToolButton>
              <ToolButton
                label="Lista numerada"
                active={editor?.isActive("orderedList")}
                onClick={() => editor?.chain().focus().toggleOrderedList().run()}
              >
                <ListOrdered size={15} />
              </ToolButton>
              <ToolButton
                label="Cita"
                active={editor?.isActive("blockquote")}
                onClick={() => editor?.chain().focus().toggleBlockquote().run()}
              >
                <Quote size={15} />
              </ToolButton>

              <span className="re-toolbar__sep" aria-hidden="true" />

              <ToolButton
                label="Alinear a la izquierda"
                active={editor?.isActive({ textAlign: "left" })}
                onClick={() => editor?.chain().focus().setTextAlign("left").run()}
              >
                <AlignLeft size={15} />
              </ToolButton>
              <ToolButton
                label="Centrar"
                active={editor?.isActive({ textAlign: "center" })}
                onClick={() => editor?.chain().focus().setTextAlign("center").run()}
              >
                <AlignCenter size={15} />
              </ToolButton>
              <ToolButton
                label="Alinear a la derecha"
                active={editor?.isActive({ textAlign: "right" })}
                onClick={() => editor?.chain().focus().setTextAlign("right").run()}
              >
                <AlignRight size={15} />
              </ToolButton>

              <span className="re-toolbar__sep" aria-hidden="true" />

              <ToolButton
                label="Enlace"
                active={editor?.isActive("link")}
                onClick={onLink}
              >
                <LinkIcon size={15} />
              </ToolButton>
              <ToolButton
                label="Insertar imagen"
                disabled={uploading === "image"}
                onClick={() => imageInput.current?.click()}
              >
                <ImageIcon size={15} />
              </ToolButton>
              <ToolButton
                label="Adjuntar archivo"
                disabled={uploading === "file"}
                onClick={() => attachInput.current?.click()}
              >
                <FileText size={15} />
              </ToolButton>

              <span className="re-toolbar__sep" aria-hidden="true" />

              <ToolButton
                label="Deshacer"
                disabled={!editor?.can().undo()}
                onClick={() => editor?.chain().focus().undo().run()}
              >
                <Undo2 size={15} />
              </ToolButton>
              <ToolButton
                label="Rehacer"
                disabled={!editor?.can().redo()}
                onClick={() => editor?.chain().focus().redo().run()}
              >
                <Redo2 size={15} />
              </ToolButton>
            </div>

            <div className="re-highlights">
              <span className="re-highlights__label">
                <Highlighter size={14} aria-hidden="true" /> Fondo
              </span>
              {HIGHLIGHTS.map((color) => (
                <button
                  key={color.color}
                  type="button"
                  className="re-swatch"
                  style={{ backgroundColor: color.color }}
                  aria-label={`Fondo ${color.name}`}
                  title={color.name}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() =>
                    editor
                      ?.chain()
                      .focus()
                      .toggleHighlight({ color: color.color })
                      .run()
                  }
                />
              ))}
              <button
                type="button"
                className="re-tool re-tool--wide"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => editor?.chain().focus().unsetHighlight().run()}
                aria-label="Quitar fondo"
                title="Quitar fondo"
              >
                <Eraser size={14} /> Quitar
              </button>
            </div>

            <div className="re-editor">
              <EditorContent editor={editor} />
            </div>

            <input
              ref={imageInput}
              id={imageInputId}
              className="re-hidden"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => onInsertImage(event.target.files?.[0])}
            />
            <input
              ref={attachInput}
              id={pdfInputId}
              className="re-hidden"
              type="file"
              multiple
              onChange={(event) => void onAttachFiles(event.target.files)}
            />

            <p className="pnl-hint">
              {uploading === "image"
                ? "Subiendo imagen…"
                : uploading === "file"
                  ? "Subiendo archivo…"
                  : "Las imágenes se insertan donde está el cursor (ancho recomendado 1600 px). Los archivos adjuntos aparecen al final del artículo."}
            </p>
          </section>

          <section className="re-files-edit">
            <div className="re-files-edit__head">
              <p className="pnl-kicker">Archivos adjuntos</p>
              <span className="pnl-hint">
                {attachments.length}/{resourceAttachmentMax}
              </span>
            </div>

            <div
              className="re-drop"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                void onAttachFiles(event.dataTransfer.files);
              }}
            >
              <p className="re-drop__text">
                Arrastrá archivos acá o elegilos desde el ordenador.
              </p>
              <button
                type="button"
                className="pnl-btn pnl-btn--solid pnl-btn--small"
                onClick={() => attachInput.current?.click()}
                disabled={uploading === "file"}
              >
                {uploading === "file" ? "Subiendo…" : "Añadir archivo"}
              </button>
              <p className="pnl-hint">
                PDF, ZIP, imágenes o cualquier archivo · hasta 30 MB cada uno ·
                se descargan al final del artículo.
              </p>
            </div>

            {attachments.length === 0 ? (
              <p className="pnl-hint">Todavía no hay archivos adjuntos.</p>
            ) : (
              <ul className="re-files-edit__list">
                {attachments.map((file) => (
                  <li key={file.assetId} className="re-files-edit__item">
                    <span className="re-files-edit__ext" aria-hidden="true">
                      {resourceFileLabel(file.filename, file.contentType)}
                    </span>
                    <span className="re-files-edit__name">{file.filename}</span>
                    <span className="re-files-edit__size">
                      {formatResourceSize(file.size)}
                    </span>
                    <button
                      type="button"
                      className="pnl-btn pnl-btn--danger pnl-btn--small"
                      onClick={() =>
                        setAttachments((current) =>
                          current.filter((item) => item.assetId !== file.assetId),
                        )
                      }
                    >
                      <Trash2 size={13} /> Quitar
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <div className="re-actions">
            <label className="re-check">
              <input
                type="checkbox"
                checked={published}
                onChange={(event) => setPublished(event.target.checked)}
              />
              <span>Publicado (visible en /recursos)</span>
            </label>

            <div className="re-actions__buttons">
              <button
                type="submit"
                className="pnl-btn pnl-btn--solid"
                disabled={saving || uploading !== null}
              >
                {uploading
                  ? "Esperá, subiendo archivo…"
                  : saving
                    ? "Guardando…"
                    : saved
                      ? "Guardar cambios"
                      : "Publicar recurso"}
              </button>
            </div>
          </div>

          {notice ? (
            <p className={`pnl-notice pnl-notice--${notice.tone}`} role="status">
              {notice.text}
            </p>
          ) : null}
        </form>
      )}
    </div>
  );
}
