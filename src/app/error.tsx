"use client";

import { useEffect } from "react";
import { NotFoundPage } from "@/components/not-found-page";

export default function Error({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app] Error de ruta:", error);
  }, [error]);

  return <NotFoundPage />;
}
