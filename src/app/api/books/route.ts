import { NextResponse } from "next/server";
import { readBooks } from "@/lib/books";
import type { BookPublic } from "@/content/books";
import { PUBLIC_CACHE } from "@/lib/api-cache";
import { cloudinaryImageUrl } from "@/lib/cloudinary-image";

/** Lista viva de los libros del carrusel LIBROS para la home. */
export async function GET() {
  const books = await readBooks();
  const payload: BookPublic[] = books
    .map((book) => {
      const imageUrl = cloudinaryImageUrl(
        book.imageUrl ||
          (book.hasImage
            ? `/api/book/${book.id}?v=${encodeURIComponent(book.updatedAt)}`
            : ""),
        760,
      );
      return {
        id: book.id,
        slug: book.slug,
        title: book.title,
        detail: book.detail,
        detailTitle: book.detailTitle,
        detailSubtitle: book.detailSubtitle,
        seoTitle: book.seoTitle,
        seoDescription: book.seoDescription,
        imageUrl,
        code: book.code,
        note: book.note,
        price: book.price,
        discount: book.discount,
        vertical: book.vertical,
        topics: book.topics,
        gallery: book.gallery,
        feature1: book.feature1,
        feature2: book.feature2,
        end: book.end,
      };
    })
    .filter((book) => Boolean(book.imageUrl));

  return NextResponse.json(
    { books: payload },
    { headers: { "Cache-Control": PUBLIC_CACHE } },
  );
}
