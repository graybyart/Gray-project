"use client";

import { useEffect } from "react";
import { NotFoundPage } from "@/components/not-found-page";

export default function DetailsError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[details-product] Error de ruta:", error);
  }, [error]);

  return <NotFoundPage />;
}
