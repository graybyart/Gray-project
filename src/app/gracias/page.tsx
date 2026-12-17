import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Diseno3Footer } from "@/app/diseno-3/diseno-3-footer";
import { readBookBySlug } from "@/lib/books";
import { readFooterMedia } from "@/lib/site-settings";
import { LIBROS_PATH, bookPath } from "@/lib/routes";
import "@/components/not-found-page.css";
import "./gracias.css";

export const metadata: Metadata = {
  title: "Estado de tu compra",
  description: "Resultado del checkout.",
  robots: { index: false, follow: false },
};

/** Pantalla posterior al pago (returnUrl del checkout de Whop). */
export default async function GraciasPage({
  searchParams,
}: PageProps<"/gracias">) {
  await connection();
  const params = await searchParams;
  const rawSlug = params.libro;
  const rawStatus = params.status;
  const slug = typeof rawSlug === "string" ? rawSlug : "";
  const status = typeof rawStatus === "string" ? rawStatus : "";
  const [book, footerMedia] = await Promise.all([
    slug ? readBookBySlug(slug) : Promise.resolve(null),
    readFooterMedia(),
  ]);
  const bookTitle = book?.title || book?.detailTitle || "";
  const bookHref = slug ? bookPath(slug) : LIBROS_PATH;

  /* Sin `status` la visita viene de un link de compra anterior a Whop: se
     mantiene la pantalla de éxito histórica. Con `status`, Whop devuelve
     `succeeded`, `failed` o `canceled`; cualquier otro valor es "en proceso". */
  const succeeded = status === "" || status === "succeeded";
  const failed = status === "failed" || status === "canceled";

  const check = succeeded ? "✓" : failed ? "×" : "…";
  const checkTone = succeeded ? "" : failed ? " d3-thanks__check--failed" : " d3-thanks__check--pending";
  const eyebrow = succeeded
    ? "Pago completado"
    : failed
      ? "Pago no completado"
      : "Pago en proceso";
  const title = succeeded
    ? "Gracias por tu compra"
    : failed
      ? "No se completó el pago"
      : "Estamos confirmando el pago";

  const text = succeeded
    ? `${
        bookTitle
          ? `Te enviamos “${bookTitle}” al email que usaste en el checkout.`
          : "Te enviamos el libro al email que usaste en el checkout."
      } Si no lo ves en tu bandeja de entrada, revisá spam o escribime por redes sociales.`
    : failed
      ? `${
          bookTitle ? `No se completó la compra de “${bookTitle}”. ` : ""
        }No se te cobró. Podés volver al libro e intentar de nuevo con otro medio de pago.`
      : `${
          bookTitle ? `El pago de “${bookTitle}” quedó en proceso. ` : ""
        }Te vamos a confirmar por email cuando se acredite; no hace falta que vuelvas a pagar.`;

  return (
    <div className="d3-404 d3-thanks not-found-page">
      <main className="d3-404__main">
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

        <span className={`d3-thanks__check${checkTone}`} aria-hidden="true">
          {check}
        </span>

        <p className="d3-404__eyebrow">{eyebrow}</p>
        <h1 className="d3-404__title">{title}</h1>
        <p className="d3-404__text">{text}</p>

        <div className="d3-404__actions">
          {failed ? (
            <Link href={bookHref} className="d3-404__btn">
              Volver al libro
            </Link>
          ) : (
            <Link href="/" className="d3-404__btn">
              Volver al inicio
            </Link>
          )}
          <Link
            href={LIBROS_PATH}
            className="d3-404__btn d3-404__btn--ghost"
          >
            Ver más libros
          </Link>
        </div>
      </main>

      <div className="wb3">
        <Diseno3Footer variant="split" basePath="/" {...footerMedia} />
      </div>
    </div>
  );
}
