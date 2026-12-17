"use client";

import Link from "next/link";
import { site } from "@/config/site";
import { useLang } from "@/lib/i18n";

export function CookiesView() {
  const { lang } = useLang();
  const isEnglish = lang === "en";

  return (
    <div className="py-14 md:py-20">
      <div className="mx-auto w-full max-w-site px-6">
        <Link
          href="/"
          className="inline-flex min-h-10 items-center gap-2 rounded-full border-2 border-ink-deep px-4 text-small font-bold text-fg transition-colors duration-150 ease-out hover:bg-ink-deep hover:text-surface"
        >
          <span aria-hidden="true">←</span>
          {isEnglish ? "Back to home" : "Volver al inicio"}
        </Link>

        <p className="eyebrow mt-10">{isEnglish ? "Legal" : "Legal"}</p>

        <h1 className="mt-3 font-display text-h1 font-bold leading-heading tracking-title text-fg">
          Cookies
        </h1>

        <p className="mt-5 max-w-prose text-lead text-fg-muted">
          {isEnglish
            ? "What this site stores and what it does not. Plain language."
            : "Qué guarda este sitio y qué no. En simple."}
        </p>

        <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
          <div className="flex max-w-prose flex-col gap-9">
            <section>
              <h2 className="font-display text-h3 font-bold leading-heading text-fg">
                {isEnglish ? "What we store" : "Qué guardamos"}
              </h2>
              <ul className="mt-3 flex flex-col gap-3 text-body leading-relaxed text-fg-muted">
                <li className="flex gap-3">
                  <span aria-hidden="true" className="text-fg">
                    —
                  </span>
                  <span>
                    {isEnglish
                      ? "Your language preference, in the browser. It never reaches the server."
                      : "Tu preferencia de idioma, en el navegador. No viaja al servidor."}
                  </span>
                </li>
                <li className="flex gap-3">
                  <span aria-hidden="true" className="text-fg">
                    —
                  </span>
                  <span>
                    {isEnglish
                      ? "We do not load analytics, advertising or tracking scripts."
                      : "No cargamos scripts de analítica, publicidad ni seguimiento."}
                  </span>
                </li>
                <li className="flex gap-3">
                  <span aria-hidden="true" className="text-fg">
                    —
                  </span>
                  <span>
                    {isEnglish
                      ? "The only cookies are technical: the panel session and the purchase process."
                      : "Las únicas cookies son técnicas: la sesión del panel y el proceso de compra."}
                  </span>
                </li>
              </ul>
            </section>

            <section>
              <h2 className="font-display text-h3 font-bold leading-heading text-fg">
                {isEnglish ? "What we don't do" : "Qué no hacemos"}
              </h2>
              <ul className="mt-3 flex flex-col gap-2 text-body leading-relaxed text-fg-muted">
                {[
                  isEnglish
                    ? "No advertising or retargeting."
                    : "Publicidad ni retargeting.",
                  isEnglish
                    ? "No user profiles and no selling data."
                    : "Perfiles de usuario ni venta de datos.",
                  isEnglish
                    ? "No login, forms or shopping cart."
                    : "Login, formularios ni carrito de compras.",
                ].map((item) => (
                  <li key={item} className="flex gap-3">
                    <span aria-hidden="true" className="text-fg">
                      —
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h2 className="font-display text-h3 font-bold leading-heading text-fg">
                {isEnglish ? "Questions" : "Dudas"}
              </h2>
              <p className="mt-3 text-body leading-relaxed text-fg-muted">
                {isEnglish
                  ? "If you have questions about what we store, write to "
                  : "Si te queda alguna duda sobre lo que guardamos, escribinos a "}
                <a
                  href={`mailto:${site.email}`}
                  className="font-bold text-fg underline underline-offset-4"
                >
                  {site.email}
                </a>
                .
              </p>
            </section>
          </div>

        </div>
      </div>
    </div>
  );
}
