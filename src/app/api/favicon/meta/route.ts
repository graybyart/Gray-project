import { detectFaviconContentType } from "@/lib/favicon";
import { readSiteMedia, readSiteMediaUrl } from "@/lib/site-settings";

export const dynamic = "force-dynamic";

/**
 * Metadatos del favicon. La URL binaria incluye la fecha de actualización:
 * cada cambio genera una URL nueva y el navegador no reutiliza la anterior.
 */
export async function GET() {
  const direct = await readSiteMediaUrl("favicon");
  if (direct) {
    return Response.json(
      {
        uploaded: true,
        href: direct.url,
        contentType: direct.contentType,
        version: direct.updatedAt,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  const file = await readSiteMedia("favicon");
  if (!file) {
    return Response.json(
      { uploaded: false, href: "/fallback-icon.svg" },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const version = encodeURIComponent(file.updatedAt);
  const contentType =
    detectFaviconContentType(file.bytes) ?? file.contentType;
  return Response.json(
    {
      uploaded: true,
      href: `/api/favicon?v=${version}`,
      contentType,
      version: file.updatedAt,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
