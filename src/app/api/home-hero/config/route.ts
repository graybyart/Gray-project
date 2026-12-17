import { NextResponse } from "next/server";
import {
  readHomeHeroBannerHref,
  readHomeHeroSource,
  readHomeHeroYoutube,
} from "@/lib/home-hero-store";
import { parseYoutubeVideoId } from "@/lib/youtube";
import { PUBLIC_CACHE } from "@/lib/api-cache";

/** Estado del vídeo del hero para el reproductor de la home. */
export async function GET() {
  const [youtube, bannerHref, videoSource] = await Promise.all([
    readHomeHeroYoutube(),
    readHomeHeroBannerHref(),
    readHomeHeroSource("video"),
  ]);

  return NextResponse.json(
    {
      youtubeId: parseYoutubeVideoId(youtube),
      hasVideoFile: Boolean(videoSource),
      videoFileUrl: videoSource ?? "/api/home-hero/video",
      bannerHref,
    },
    { headers: { "Cache-Control": PUBLIC_CACHE } },
  );
}
