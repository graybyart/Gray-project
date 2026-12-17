import type { BookRecord } from "@/content/books";
import { bookPath } from "@/lib/routes";
import { site } from "@/config/site";

function absolute(value: string): string {
  if (!value) return site.url;
  if (/^https?:\/\//i.test(value)) return value;
  return new URL(value, site.url).toString();
}

function parsePrice(value: string): number | null {
  const cleaned = value
    .replace(/[^\d.,]/g, "")
    .replace(/\.(?=\d{3}\b)/g, "")
    .replace(",", ".");
  const price = Number(cleaned);
  return Number.isFinite(price) && price > 0 ? price : null;
}

/** Inyecta JSON-LD sin permitir que el contenido cierre el <script>. */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

/** Organización, artista y sitio. Se inyecta una vez en el layout raíz. */
export function siteJsonLd() {
  const sameAs = Object.values(site.links).filter(Boolean);
  const organizationId = `${site.url}/#organization`;
  const personId = `${site.url}/#person`;
  const websiteId = `${site.url}/#website`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": organizationId,
        name: site.wordmark,
        alternateName: site.name,
        url: site.url,
        logo: absolute(site.logoSrc),
        email: site.email,
        sameAs,
      },
      {
        "@type": "Person",
        "@id": personId,
        name: site.name,
        alternateName: site.wordmark,
        url: site.url,
        image: absolute(site.logoSrc),
        sameAs,
      },
      {
        "@type": "WebSite",
        "@id": websiteId,
        url: site.url,
        name: site.wordmark,
        description: site.description,
        inLanguage: "es",
        publisher: { "@id": organizationId },
      },
    ],
  };
}

/** Libro + oferta para las páginas de detalle. */
export function bookJsonLd(book: BookRecord) {
  const cover =
    book.imageUrl ||
    (book.hasImage
      ? `/api/book/${book.id}?v=${encodeURIComponent(book.updatedAt)}`
      : "");
  const priceUsd = parsePrice(book.end?.priceUsd ?? "");
  const priceArs = parsePrice(book.end?.priceArs ?? "");
  const price = priceUsd ?? priceArs;
  const currency = priceUsd ? "USD" : "ARS";
  const url = `${site.url}${bookPath(book.slug)}`;

  return {
    "@context": "https://schema.org",
    "@type": ["Book", "Product"],
    name: book.detailTitle || book.title,
    alternateName: book.title,
    description: book.detailSubtitle || book.detail,
    url,
    sku: book.slug,
    ...(cover ? { image: [absolute(cover)] } : {}),
    inLanguage: "es",
    bookFormat: "https://schema.org/EBook",
    author: { "@type": "Person", name: site.name },
    publisher: { "@type": "Organization", name: site.wordmark },
    brand: { "@type": "Brand", name: site.wordmark },
    ...(price
      ? {
          offers: {
            "@type": "Offer",
            url,
            price: String(price),
            priceCurrency: currency,
            availability: "https://schema.org/InStock",
          },
        }
      : {}),
  };
}
