"use client";

import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLang } from "@/lib/i18n";
import "./cookie-consent.css";

export type CookieConsentValue = "accepted" | "rejected";

const COOKIE_CONSENT_KEY = "grayby-cookie-consent";

/** Rutas internas donde no tiene sentido mostrar el aviso. */
const HIDDEN_PATH_PREFIXES = ["/panel", "/desing-system", "/cookies"];

type CookieConsentContextValue = {
  consent: CookieConsentValue | null;
  ready: boolean;
  setConsent: (value: CookieConsentValue) => void;
};

const CookieConsentContext =
  createContext<CookieConsentContextValue | null>(null);

export function CookieConsentProvider({ children }: { children: ReactNode }) {
  const [consent, setConsentState] = useState<CookieConsentValue | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    } catch {
      stored = null;
    }

    if (stored === "accepted" || stored === "rejected") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hidratación desde localStorage
      setConsentState(stored);
    }
    setReady(true);
  }, []);

  const setConsent = useCallback((value: CookieConsentValue) => {
    setConsentState(value);
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, value);
    } catch {
      /* almacenamiento no disponible: la elección dura la sesión */
    }
  }, []);

  const value = useMemo<CookieConsentContextValue>(
    () => ({ consent, ready, setConsent }),
    [consent, ready, setConsent],
  );

  return (
    <CookieConsentContext.Provider value={value}>
      {children}
      {ready && consent === null ? <CookieBanner /> : null}
    </CookieConsentContext.Provider>
  );
}

function CookieBanner() {
  const pathname = usePathname();
  const { lang } = useLang();
  const { setConsent } = useCookieConsent();
  const isEnglish = lang === "en";

  if (HIDDEN_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }

  return (
    <section
      className="cookie-consent"
      role="region"
      aria-labelledby="cookie-consent-title"
    >
      <div className="cookie-consent__copy">
        <h2 className="cookie-consent__title" id="cookie-consent-title">
          Cookies
        </h2>
        <p className="cookie-consent__text">
          {isEnglish
            ? "We use analytics cookies to measure traffic. You can accept or reject them any time."
            : "Usamos cookies analíticas para medir el tráfico. Podés aceptarlas o rechazarlas cuando quieras."}{" "}
          <Link className="cookie-consent__link" href="/cookies">
            {isEnglish ? "More about cookies" : "Más información sobre cookies"}
          </Link>
        </p>
      </div>
      <div className="cookie-consent__actions">
        <button
          type="button"
          className="cookie-consent__btn"
          onClick={() => setConsent("rejected")}
        >
          {isEnglish ? "Reject" : "Rechazar"}
        </button>
        <button
          type="button"
          className="cookie-consent__btn cookie-consent__btn--accept"
          onClick={() => setConsent("accepted")}
        >
          {isEnglish ? "Accept" : "Aceptar"}
        </button>
      </div>
    </section>
  );
}

/** Analítica de Vercel: solo se monta si el usuario aceptó. */
export function ConsentAnalytics() {
  const { consent, ready } = useCookieConsent();

  if (!ready || consent !== "accepted") return null;

  return (
    <>
      <Analytics />
      <SpeedInsights />
    </>
  );
}

export function useCookieConsent() {
  const context = useContext(CookieConsentContext);
  if (!context) {
    throw new Error(
      "useCookieConsent debe usarse dentro de CookieConsentProvider",
    );
  }
  return context;
}
