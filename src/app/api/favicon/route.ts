import { NextResponse } from "next/server";
import { detectFaviconContentType } from "@/lib/favicon";
import { readSiteMedia, readSiteMediaUrl } from "@/lib/site-settings";

export const dynamic = "force-dynamic";

/**
 * Sirve el favicon cargado desde el panel. Si no existe, usa el ícono SVG de
 * respaldo. La URL versionada se puede cachear; la URL sin versión no.
 */
export async function GET(request: Request) {
  const direct = await readSiteMediaUrl("favicon");
  if (direct) {
    return new Response(null, {
      status: 307,
      headers: {
        Location: direct.url,
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  }
  const file = await readSiteMedia("favicon");
  if (!file) {
    return NextResponse.redirect(
      new URL("/fallback-icon.svg", request.url),
      {
        status: 307,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  const versioned = Boolean(new URL(request.url).searchParams.get("v"));
  const contentType =
    detectFaviconContentType(file.bytes) ?? file.contentType;
  return new Response(new Uint8Array(file.bytes), {
    headers: {
      "Content-Type": contentType,
      "Cache-Control": versioned
        ? "public, max-age=31536000, immutable"
        : "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
