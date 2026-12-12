"use client";

import { useEffect } from "react";
import { NotFoundPage } from "@/components/not-found-page";

export default function SiteError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[site] Error de ruta:", error);
  }, [error]);

  return <NotFoundPage variant="embedded" />;
}
