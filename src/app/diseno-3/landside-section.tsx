"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { pick, useLang, type Lang } from "@/lib/i18n";
import { bookPath } from "@/lib/routes";
import { bookPages, type BookPublic } from "@/content/books";
import { fitLetterTitle, LetterTitle } from "./letter-title";
import { cloudinaryImageUrl, cloudinarySrcSet } from "@/lib/cloudinary-image";
import "./landside-section.css";

type BookTopic = {
  title: string;
  subtitle: string;
  from: number;
  to: number;
};

type Look = {
  id: number;
  slug: string;
  name: string;
  img: string;
  /** Texto largo de la ficha. */
  detail: string;
  topics: BookTopic[];
};

const IMG = (n: number) => `/media/diseno2/imagenes-diseno3/${n}.webp`;

const DEFAULT_TOPICS: BookTopic[] = [
  {
    title: "Introducción al dibujo",
    subtitle: "",
    from: 4,
    to: 9,
  },
  {
    title: "Materiales y herramientas",
    subtitle: "",
    from: 10,
    to: 17,
  },
  {
    title: "El lenguaje de las líneas",
    subtitle: "",
    from: 18,
    to: 25,
  },
  {
    title: "Formas y construcción",
    subtitle: "",
    from: 26,
    to: 35,
  },
];

const BOOK_COPY = {
  es: {
    title: "Fundamentos del dibujo",
    body: "Aprende los principios esenciales del dibujo desde cero. Descubre cómo observar, construir formas, comprender las proporciones y dar volumen a tus ilustraciones. Una guía práctica para desarrollar tus habilidades y ganar confianza en cada trazo.",
    details: "Ver detalles",
  },
  en: {
    title: "Drawing Fundamentals",
    body: "Learn the essential principles of drawing from scratch. Discover how to observe, build shapes, understand proportions and give volume to your illustrations. A practical guide to developing your skills and gaining confidence in every stroke.",
    details: "View details",
  },
} as const;

type BookCopy = (typeof BOOK_COPY)[keyof typeof BOOK_COPY];

const DEFAULT_LOOKS: Look[] = [
  { id: 1, slug: "window-seat", name: "Window Seat", img: IMG(1), detail: BOOK_COPY.es.body, topics: DEFAULT_TOPICS },
  { id: 2, slug: "carry-on", name: "Carry-On", img: IMG(3), detail: BOOK_COPY.es.body, topics: DEFAULT_TOPICS },
  { id: 3, slug: "red-eye", name: "Red-Eye", img: IMG(2), detail: BOOK_COPY.es.body, topics: DEFAULT_TOPICS },
  { id: 4, slug: "duty-free", name: "Duty Free", img: IMG(4), detail: BOOK_COPY.es.body, topics: DEFAULT_TOPICS },
  { id: 5, slug: "layover", name: "Layover", img: IMG(5), detail: BOOK_COPY.es.body, topics: DEFAULT_TOPICS },
  { id: 6, slug: "arrivals-hall", name: "Arrivals Hall", img: IMG(6), detail: BOOK_COPY.es.body, topics: DEFAULT_TOPICS },
  { id: 7, slug: "final-call", name: "Final Call", img: IMG(7), detail: BOOK_COPY.es.body, topics: DEFAULT_TOPICS },
  { id: 8, slug: "lost-luggage", name: "Lost Luggage", img: IMG(1), detail: BOOK_COPY.es.body, topics: DEFAULT_TOPICS },
  { id: 9, slug: "home-time", name: "Home Time", img: IMG(2), detail: BOOK_COPY.es.body, topics: DEFAULT_TOPICS },
];

/** Contenido de la boleta: se usa en el escritorio y en el modal móvil. */
function BookDetails({
  book,
  copy,
  lang,
  dataOpen,
  className,
}: {
  book: Look;
  copy: BookCopy;
  lang: Lang;
  dataOpen?: boolean;
  className?: string;
}) {
  const pageLabel = lang === "en" ? "Pg." : "Pág.";
  const pad = (value: number) => String(value).padStart(2, "0");

  return (
    <aside
      className={`wb3-ls__tag${className ? ` ${className}` : ""}`}
      data-open={dataOpen}
    >
      <h3 className="wb3-ls__book-title">{book.name}</h3>
      <p className="wb3-ls__book-desc">{book.detail || copy.body}</p>

      <ol className="wb3-ls__book-toc">
        {book.topics.map((topic, index) => (
          <li key={`${topic.title}-${index}`}>
            <b>{String(index + 1).padStart(2, "0")}</b>
            <span>{topic.title}</span>
            <em>
              {pageLabel} {pad(topic.from)} — {pad(topic.to)}
            </em>
          </li>
        ))}
      </ol>

      <div className="wb3-ls__book-actions">
        <a
          className="wb3-ls__book-btn wb3-ls__book-btn--solid"
          href={bookPath(book.slug)}
        >
          {copy.details} <span aria-hidden>→</span>
        </a>
      </div>
    </aside>
  );
}

const STEP = 0.42;

function lookFromBook(book: BookPublic): Look {
  return {
    id: book.id,
    slug: book.slug,
    name: book.title,
    img: cloudinaryImageUrl(book.imageUrl, 760),
    detail: book.detail,
    topics: book.topics,
  };
}

/** Réplica animada del carrusel Landside (Scrolltide). */
export function LandsideSection({
  initialBooks = [],
  introTitle: customIntroTitle,
  anchor = "libros",
}: {
  initialBooks?: BookPublic[];
  introTitle?: string;
  /** Ancla editable de la sección (Panel → Configuraciones). */
  anchor?: string;
}) {
  const { lang } = useLang();
  const router = useRouter();
  const [view, setView] = useState<"belt" | "board">("belt");
  const looks =
    initialBooks.length > 0 ? initialBooks.map(lookFromBook) : DEFAULT_LOOKS;
  const [active, setActive] = useState(1);
  const [tagOpen, setTagOpen] = useState(true);
  const [dragAngle, setDragAngle] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [beltWidth, setBeltWidth] = useState(1200);
  const [detailsOpen, setDetailsOpen] = useState(false);

  const beltRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const introTitleRef = useRef<HTMLHeadingElement>(null);
  const [introActive, setIntroActive] = useState(false);
  const dragRef = useRef({ startX: 0, active: false, dragging: false });

  const TOTAL = looks.length;
  const look = looks[active] ?? looks[0]!;
  const copy = BOOK_COPY[lang];
  const introTitle = customIntroTitle || pick(lang, "Libros", "Books");

  /* Reveal del encabezado al llegar a la sección. */
  useEffect(() => {
    const el = introRef.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- fallback sin observer
      setIntroActive(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setIntroActive(true);
        observer.disconnect();
      },
      { rootMargin: "0px 0px -18% 0px", threshold: 0 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  /* El título de Libros tampoco parte palabras: si una no entra, se achica. */
  useEffect(() => {
    const element = introTitleRef.current;
    if (!element) return;

    const fit = () => fitLetterTitle(element);
    fit();
    window.addEventListener("resize", fit);
    document.fonts?.ready.then(fit).catch(() => {});

    return () => window.removeEventListener("resize", fit);
  }, [introTitle]);

  useLayoutEffect(() => {
    const measure = () => {
      const belt = beltRef.current;
      if (belt) setBeltWidth(belt.clientWidth);

      const section = sectionRef.current;
      const stage = section?.querySelector(".wb3-ls__stage");
      const toggle = section?.querySelector(".wb3-ls__viewtoggle");
      const tag = section?.querySelector(".wb3-ls__tag");
      if (section && stage && tag) {
        const origin = toggle
          ? toggle.getBoundingClientRect().bottom
          : section.getBoundingClientRect().top;
        const distance = Math.max(
          0,
          tag.getBoundingClientRect().top - origin,
        );
        section.style.setProperty("--wb3-drop", `${Math.round(distance)}px`);
      }
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [view, TOTAL]);

  /* El cambio de libro es siempre manual: flechas, tarjetas o arrastre.
     No hay temporizador automático. */

  /* Modal móvil de detalles: Escape, bloqueo de scroll y cierre al pasar a
     escritorio (donde la boleta vuelve a colgar del hero). */
  useEffect(() => {
    if (!detailsOpen) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDetailsOpen(false);
    };
    const desktop = window.matchMedia("(min-width: 1101px)");
    const onDesktop = () => {
      if (desktop.matches) setDetailsOpen(false);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onDesktop);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onDesktop);
    };
  }, [detailsOpen]);

  const goTo = (dir: number) =>
    setActive((current) => (current + dir + TOTAL) % TOTAL);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = {
      startX: event.clientX,
      active: true,
      dragging: false,
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = event.clientX - dragRef.current.startX;

    if (!dragRef.current.dragging) {
      if (Math.abs(dx) < 6) return;
      dragRef.current.dragging = true;
      setDragging(true);
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }

    setDragAngle(dx / (beltWidth * 0.4));
  };

  const onPointerUp = () => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    if (!dragRef.current.dragging) return;
    dragRef.current.dragging = false;
    setDragging(false);
    const steps = Math.round(-dragAngle / STEP);
    if (steps !== 0) {
      setActive((current) => (current + steps + TOTAL * 4) % TOTAL);
    }
    setDragAngle(0);
  };

  return (
    <section
      ref={sectionRef}
      id={anchor}
      className="wb3-ls"
      aria-label={pick(lang, "Landside — look editorial", "Landside — editorial look")}
    >
      <div className="wb3-ls__inner">
        <div className="wb3-ls__topbar">
          <div
            ref={introRef}
            className={`wb3-ls__intro js-reveal${introActive ? " is-active" : ""}`}
          >
            <div className="wb3-ls__intro-head">
              <h2
                ref={introTitleRef}
                className="wb3-ls__intro-title"
                aria-label={introTitle}
              >
                <LetterTitle
                  title={introTitle}
                  letterClassName="wb3-ls__intro-letter"
                  baseDelay={0.05}
                  stepDelay={0.05}
                />
              </h2>
              <div
                className="wb3-ls__viewtoggle"
                role="group"
                aria-label={pick(lang, "Vista", "View")}
              >
                <button
                  type="button"
                  data-active={view === "belt"}
                  onClick={() => setView("belt")}
                >
                  <svg viewBox="0 0 24 24" aria-hidden>
                    <ellipse cx="12" cy="12" rx="9" ry="5.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                    <ellipse cx="12" cy="12" rx="4" ry="2.2" fill="currentColor" />
                  </svg>
                  {pick(lang, "Amplio", "Wide")}
                </button>
                <button
                  type="button"
                  data-active={view === "board"}
                  onClick={() => setView("board")}
                >
                  <svg viewBox="0 0 24 24" aria-hidden>
                    {[4, 12, 20].map((x) =>
                      [4, 12, 20].map((y) => (
                        <rect key={`${x}-${y}`} x={x - 2} y={y - 2} width="3" height="3" fill="currentColor" />
                      )),
                    )}
                  </svg>
                  {pick(lang, "Grilla", "Grid")}
                </button>
              </div>
            </div>
            <p className="wb3-ls__intro-text">
              {lang === "en" ? (
                <>
                  Explore complete books or choose individual titles organised
                  by topic.{" "}
                  <span className="wb3-ls__intro-mark">
                    Find inspiration, learn new techniques
                  </span>{" "}
                  and take your drawing to the next level.
                </>
              ) : (
                <>
                  Explora libros completos o elige títulos individuales
                  organizados por temática.{" "}
                  <span className="wb3-ls__intro-mark">
                    Encuentra inspiración, aprende nuevas técnicas
                  </span>{" "}
                  y lleva tu dibujo al siguiente nivel.
                </>
              )}
            </p>
          </div>
        </div>

        {view === "belt" ? (
          <div className="wb3-ls__stage">
            <div
              ref={beltRef}
              className="wb3-ls__belt"
              data-dragging={dragging}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              {looks.map((item, index) => {
                const raw = index - active;
                const offset = ((raw + TOTAL / 2 + TOTAL) % TOTAL) - TOTAL / 2;
                const angle = offset * STEP + dragAngle;
                const x = Math.sin(angle) * beltWidth * 0.4;
                const y = -(1 - Math.cos(angle)) * 150;
                const scale = 0.55 + 0.45 * Math.cos(angle);
                const blur =
                  index === active ? 0 : 2.2 + Math.abs(offset) * 1.2;
                const opacity = 1 - Math.min(0.45, (1 - Math.cos(angle)) * 0.32);

                return (
                  <button
                    key={`${item.id}-${index}`}
                    type="button"
                    className="wb3-ls__card"
                    data-active={index === active}
                    style={{
                      transform: `translateX(calc(-50% + ${x.toFixed(1)}px)) translateY(${y.toFixed(1)}px) scale(${scale.toFixed(3)})`,
                      filter: `blur(${blur.toFixed(2)}px)`,
                      opacity,
                      zIndex: 10 - Math.abs(Math.round(offset)),
                    }}
                    onClick={() => {
                      setActive(index);
                      setTagOpen(true);
                    }}
                  >
                    <img
                      src={item.img}
                      srcSet={cloudinarySrcSet(item.img, [320, 480, 760, 1000])}
                      sizes="(max-width: 900px) 48vw, 380px"
                      alt={item.name}
                      draggable={false}
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                );
              })}

              <div className="wb3-ls__arrows">
                <button
                  type="button"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => goTo(-1)}
                  aria-label={pick(lang, "Look anterior", "Previous look")}
                >
                  ‹
                </button>
                <button
                  type="button"
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={() => goTo(1)}
                  aria-label={pick(lang, "Look siguiente", "Next look")}
                >
                  ›
                </button>
              </div>
            </div>

            <div
              className="wb3-ls__hang"
              key={`${look.id}-${active}`}
              data-open={tagOpen}
              aria-hidden={!tagOpen}
            >
              <span className="wb3-ls__thread" aria-hidden />
              <span className="wb3-ls__hook" aria-hidden />
              <BookDetails book={look} copy={copy} lang={lang} dataOpen={tagOpen} />
            </div>

            <button
              type="button"
              className="wb3-ls__mobile-details"
              onClick={() => setDetailsOpen(true)}
              aria-haspopup="dialog"
            >
              {pick(lang, "Detalles", "Details")}
              <span aria-hidden>→</span>
            </button>
          </div>
        ) : (
          <>
            {/* Efecto 01 fijo: en escritorio se activa al hover; en táctil
                queda siempre activo desde el CSS. */}
            <div className="wb3-ls__grid" data-style="1">
              {looks.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  className="wb3-ls__grid-item"
                  data-active={index === active}
                  onClick={() => router.push(bookPath(item.slug))}
                >
                    <span className="wb3-ls__grid-media">
                      <img
                        src={item.img}
                        srcSet={cloudinarySrcSet(item.img, [320, 480, 760, 1000])}
                        sizes="(max-width: 900px) 48vw, 25vw"
                        alt={item.name}
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="wb3-ls__grid-shade" aria-hidden="true" />
                      <span className="wb3-ls__grid-info">
                        <span className="wb3-ls__grid-title">{item.name}</span>
                        <span className="wb3-ls__grid-stats">
                          <span>
                            <b>{item.topics.length}</b>{" "}
                            {pick(lang, "temas", "topics")}
                          </span>
                          <span>
                            <b>{bookPages(item.topics)}</b>{" "}
                            {pick(lang, "hojas", "pages")}
                          </span>
                        </span>
                      </span>
                    </span>
                  </button>
                ))}
            </div>
          </>
        )}
      </div>

      {detailsOpen
        ? createPortal(
            <div
              className="wb3 wb3-ls-modal"
              role="dialog"
              aria-modal="true"
              aria-label={look.name}
              data-lenis-prevent=""
              onClick={(event) => {
                if (event.target === event.currentTarget) setDetailsOpen(false);
              }}
            >
              <div className="wb3-ls-modal__panel">
                <button
                  type="button"
                  className="wb3-ls-modal__close"
                  aria-label={pick(lang, "Cerrar", "Close")}
                  onClick={() => setDetailsOpen(false)}
                >
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
                    <path
                      d="M6 6 18 18M18 6 6 18"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
                <BookDetails
                  book={look}
                  copy={copy}
                  lang={lang}
                  className="wb3-ls__tag--modal"
                />
              </div>
            </div>,
            document.body,
          )
        : null}
    </section>
  );
}
