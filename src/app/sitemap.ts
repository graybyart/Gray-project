import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { readBooks } from "@/lib/books";
import { readResources } from "@/lib/resources";
import { site } from "@/config/site";

/**
 * sitemap.xml
 * Dinámico: incluye los libros publicados en Supabase, así los que se crean
 * desde el panel aparecen sin tocar código.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();

  let books: Awaited<ReturnType<typeof readBooks>> = [];
  try {
    books = await readBooks();
  } catch {
    books = [];
  }

  let resources: Awaited<ReturnType<typeof readResources>> = [];
  try {
    resources = await readResources();
  } catch {
    resources = [];
  }

  const bookPages = books.map((book) => ({
    url: `${site.url}/details-product/${book.slug}`,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

  const resourcePages = resources.map((item) => ({
    url: `${site.url}/recursos/${item.slug}`,
    changeFrequency: "monthly" as const,
    priority: 0.5,
  }));

  return [
    {
      url: site.url,
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: `${site.url}/details-product`,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    ...bookPages,
    {
      url: `${site.url}/documentos`,
      changeFrequency: "yearly",
      priority: 0.6,
    },
    {
      url: `${site.url}/cookies`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${site.url}/terminos`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
    {
      url: `${site.url}/recursos`,
      changeFrequency: "weekly",
      priority: 0.6,
    },
    ...resourcePages,
  ];
}
