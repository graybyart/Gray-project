import { Fragment } from "react";

/**
 * Títulos con reveal por letras.
 *
 * Cada letra se anima por separado, pero las letras se agrupan por palabra
 * para que el navegador solo pueda cortar la línea entre palabras completas.
 * Si una palabra no entra en el contenedor, se achica el título lo justo.
 */

export const LETTER_WORD_CLASS = "wb3-letter-word";

export function splitTitleWords(title: string): string[] {
  return title.trim().split(/\s+/).filter(Boolean);
}

type LetterTitleProps = {
  title: string;
  letterClassName: string;
  baseDelay?: number;
  stepDelay?: number;
};

/** Render de React para un título agrupado por palabras. */
export function LetterTitle({ title }: LetterTitleProps) {
  /* Título completo en un solo nodo: evita que Google lea letras sueltas. */
  return <>{title}</>;
}

/** Reemplaza el contenido de un título animado por letras agrupadas por palabra. */
export function setLetterTitle(element: Element | null, title: string) {
  if (!element) return;

  /* Texto completo en un solo nodo: los buscadores leen “NOVEDADES” y no
     “N O V E D A D E S”. La animación se aplica al título entero por CSS. */
  element.setAttribute("aria-label", title);
  element.textContent = title;
  fitLetterTitle(element);
}

/** Ancho real disponible del título dentro de su contenedor. */
function availableTitleWidth(element: HTMLElement): number {
  const parent = element.parentElement;
  if (!parent) return element.clientWidth;

  const parentStyle = getComputedStyle(parent);
  const parentWidth =
    parent.getBoundingClientRect().width -
    (parseFloat(parentStyle.paddingLeft) || 0) -
    (parseFloat(parentStyle.paddingRight) || 0);
  if (!(parentWidth > 0)) return element.clientWidth;

  /* En contenedores flex (título + flechas, por ejemplo) el título no puede
     ocupar el ancho de sus hermanos ni los huecos entre ellos. */
  if (parentStyle.display.includes("flex")) {
    const gap = parseFloat(parentStyle.columnGap || parentStyle.gap) || 0;
    let siblingsWidth = 0;
    let siblingsCount = 0;
    for (const child of Array.from(parent.children)) {
      if (child === element) continue;
      if (getComputedStyle(child).position === "absolute") continue;
      siblingsWidth += child.getBoundingClientRect().width;
      siblingsCount += 1;
    }
    const available = parentWidth - siblingsWidth - gap * siblingsCount;
    return available > 0 ? available : parentWidth;
  }

  return parentWidth;
}

/**
 * Si una palabra (o toda la línea, cuando el título no admite saltos) es más
 * ancha que el contenedor, reduce el font-size del título completo para que
 * entre entera. Se recalcula siempre desde el tamaño base definido en CSS.
 *
 * La medición se hace con un clon invisible y sin transformaciones para que
 * no la afecten el sesgo (skew), las animaciones de entrada ni el zoom de
 * texto de los navegadores móviles.
 */
export function fitLetterTitle(element: Element | null) {
  if (!(element instanceof HTMLElement)) return;

  element.style.removeProperty("font-size");

  const available = availableTitleWidth(element);
  if (!available) return;

  const style = getComputedStyle(element);
  const base = parseFloat(style.fontSize);
  if (!Number.isFinite(base) || base <= 0) return;

  const text = (element.textContent ?? "").trim();
  if (!text) return;

  const probe = document.createElement("span");
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = [
    "position:absolute",
    "left:-9999px",
    "top:0",
    "visibility:hidden",
    "pointer-events:none",
    "display:inline-block",
    "white-space:nowrap",
  ].join(";");
  probe.style.fontFamily = style.fontFamily;
  probe.style.fontSize = style.fontSize;
  probe.style.fontWeight = style.fontWeight;
  probe.style.fontStyle = style.fontStyle;
  probe.style.letterSpacing = style.letterSpacing;
  probe.style.textTransform = style.textTransform;
  element.parentElement?.appendChild(probe);

  const noWrap = style.whiteSpace.includes("nowrap") || style.whiteSpace.startsWith("pre");
  const parts = noWrap ? [text] : text.split(/\s+/);
  let widest = 0;
  for (const part of parts) {
    if (!part) continue;
    probe.textContent = part;
    widest = Math.max(widest, probe.offsetWidth);
  }
  probe.remove();

  if (!(widest > 0)) return;

  /* Margen para el sesgo de algunos títulos y para diferencias de render. */
  const target = available * 0.95;
  if (widest <= target) return;

  const scaled = Math.max(1, base * (target / widest));
  element.style.fontSize = `${scaled.toFixed(2)}px`;
}
