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

/**
 * Si una palabra es más ancha que el contenedor, reduce el font-size del
 * título completo para que entre entera. Se recalcula siempre desde el
 * tamaño base definido en CSS.
 */
export function fitLetterTitle(element: Element | null) {
  if (!(element instanceof HTMLElement)) return;

  element.style.removeProperty("font-size");

  const available = element.clientWidth;
  if (!available) return;

  let widest = 0;
  const words = element.querySelectorAll<HTMLElement>(
    `.${LETTER_WORD_CLASS}`,
  );
  if (words.length > 0) {
    words.forEach((word) => {
      widest = Math.max(widest, word.scrollWidth);
    });
  } else {
    widest = element.scrollWidth;
  }

  if (widest <= available) return;

  const base = parseFloat(getComputedStyle(element).fontSize);
  if (!Number.isFinite(base) || base <= 0) return;

  const scaled = Math.max(1, base * (available / widest) * 0.98);
  element.style.fontSize = `${scaled.toFixed(2)}px`;
}
