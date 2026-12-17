"use client";

import { useId } from "react";
import "./slug-field.css";

/**
 * Campo ENLACE (SLUG) reutilizable para el panel.
 *
 * Regla fija: todo contenido nuevo con página propia usa este campo para que
 * la dirección limpia (`/libros/…`, `/recursos/…`) sea editable a mano.
 */
export function SlugField({
  label = "Enlace (slug)",
  prefix,
  value,
  onChange,
  placeholder,
  hint,
  maxLength = 80,
  className = "",
  id,
}: {
  label?: string;
  /** Parte fija que se muestra antes del input, p. ej. `/libros/`. */
  prefix: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  maxLength?: number;
  className?: string;
  id?: string;
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <label className={`pnl-field pnl-slug-field ${className}`.trim()} htmlFor={inputId}>
      <span>{label}</span>
      <span className="pnl-slug">
        <span className="pnl-slug__prefix" aria-hidden="true">
          {prefix}
        </span>
        <input
          id={inputId}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          spellCheck={false}
          autoCapitalize="none"
          autoCorrect="off"
        />
      </span>
      {hint ? <span className="pnl-hint">{hint}</span> : null}
    </label>
  );
}
