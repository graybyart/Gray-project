import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { piezaPorSlug, piezas } from "@/content/piezas";
import { PiezaView } from "./pieza-view";

/**
 * Ficha de pieza — estructura híbrida (ADR 0003).
 * `params` es una Promise en Next 16: acceso solo asíncrono.
 * `generateStaticParams` debe devolver al menos un parámetro (cacheComponents).
 */
export function generateStaticParams() {
  return piezas.map((pieza) => ({ slug: pieza.slug }));
}

type Props = PageProps<"/portafolio/[slug]">;

export async function generateMetadata({
  params,
}: Props): Promise<Metadata> {
  const { slug } = await params;
  const pieza = piezaPorSlug(slug);

  if (!pieza) {
    return { title: "Pieza no encontrada", robots: { index: false, follow: false } };
  }

  return {
    title: pieza.titulo,
    robots: { index: false, follow: false },
    description: `${pieza.titulo} (${pieza.anio}). ${pieza.tecnica}, ${pieza.dimensiones}.`,
    openGraph: {
      title: pieza.titulo,
      description: `${pieza.tecnica}, ${pieza.dimensiones}, ${pieza.anio}.`,
      images: [pieza.imagen],
    },
  };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const pieza = piezaPorSlug(slug);

  if (!pieza) notFound();

  const indice = piezas.findIndex((p) => p.slug === slug);
  const anterior = indice > 0 ? piezas[indice - 1] : undefined;
  const siguiente =
    indice >= 0 && indice < piezas.length - 1 ? piezas[indice + 1] : undefined;

  return (
    <PiezaView
      pieza={pieza}
      anterior={anterior}
      siguiente={siguiente}
    />
  );
}
