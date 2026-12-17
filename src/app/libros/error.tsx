"use client";

import { useEffect } from "react";
import { NotFoundPage } from "@/components/not-found-page";

export default function LibrosError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[libros] Error de ruta:", error);
  }, [error]);

  return <NotFoundPage />;
}
