import { NextResponse } from "next/server";
import { pickRandomPromotion } from "@/lib/promotion";
import { promotionImageUrl } from "@/content/promotion";
import type { PromotionPublic } from "@/content/promotion";
import { PUBLIC_CACHE } from "@/lib/api-cache";
import { cloudinaryImageUrl } from "@/lib/cloudinary-image";

/** Promoción activa al azar para el aviso de entrada de la home. */
export async function GET() {
  const promo = await pickRandomPromotion();

  const imageUrl = promo
    ? cloudinaryImageUrl(
        promotionImageUrl(promo.imageUrl) ||
          (promo.hasImage
            ? `/api/promotion/image/${promo.id}?v=${encodeURIComponent(promo.updatedAt)}`
            : ""),
        900,
      )
    : "";

  const payload: PromotionPublic = {
    enabled: Boolean(promo && imageUrl),
    confetti: Boolean(promo?.confetti),
    title: promo?.title ?? "",
    description: promo?.description ?? "",
    imageUrl,
    version: promo?.updatedAt ?? "",
  };

  return NextResponse.json(payload, {
    headers: { "Cache-Control": PUBLIC_CACHE },
  });
}
