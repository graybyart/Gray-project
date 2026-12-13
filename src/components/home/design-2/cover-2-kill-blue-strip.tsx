"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { site } from "@/config/site";
import { COVER2_KILL_BLUE_MENU } from "@/content/cover-2-kill-blue-menu";
import "./cover-2-kill-blue-strip.css";

const SNS = [
  { href: "https://x.com/KILLBLUE_PR", label: "X", icon: "fa-brands fa-x-twitter" },
  { href: site.links.instagram, label: "Instagram", icon: "fa-brands fa-instagram" },
  { href: "https://www.tiktok.com/@killblue_official", label: "TikTok", icon: "fa-brands fa-tiktok" },
] as const;

function useKillBlueFonts() {
  useEffect(() => {
    const add = (id: string, src: string) => {
      if (document.getElementById(id)) return;
      const script = document.createElement("script");
      script.id = id;
      script.src = src;
      script.async = true;
      document.head.appendChild(script);
    };
    add("kb-typekit-hero", "https://use.typekit.net/rke0ypg.js");
    add("kb-fontawesome-hero", "https://kit.fontawesome.com/672520b56f.js");
    try {
      const w = window as Window & { Typekit?: { load: (o?: object) => void } };
      if (w.Typekit) w.Typekit.load();
    } catch {
      /* fuentes opcionales */
    }
  }, []);
}

export function Cover2KillBlueStrip() {
  const [appr, setAppr] = useState(false);
  /** Idioma solo visual: no cambia el contenido de la página. */
  const [lang, setLang] = useState<"en" | "es">("es");
  const stripRef = useRef<HTMLElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  useKillBlueFonts();

  useEffect(() => {
    const frame = requestAnimationFrame(() => setAppr(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const strip = stripRef.current;
    const wrap = wrapRef.current;
    const zone = strip?.closest(".cover-2-kb-rail-zone");
    if (!strip || !wrap || !zone || !strip.closest(".design-2-stock--kb-rail")) return;

    const zoneEl = zone as HTMLElement;
    let raf = 0;

    const tearReservePx = () => {
      const tear = zoneEl.querySelector<HTMLElement>(".cover-2-kb-tear");
      return tear ? Math.round(tear.getBoundingClientRect().height) : 64;
    };

    const resetWrap = () => {
      wrap.style.position = "";
      wrap.style.top = "";
      wrap.style.left = "";
      wrap.style.width = "";
      wrap.style.bottom = "";
      delete wrap.dataset.kbStick;
    };

    const syncMenuStick = () => {
      const zoneRect = zoneEl.getBoundingClientRect();
      const stripW = strip.offsetWidth;
      const wrapH = wrap.offsetHeight;
      const tearH = tearReservePx();
      const viewportStick = Math.max(wrapH + tearH, window.innerHeight * 0.01);
      const railEndInView = zoneRect.bottom <= window.innerHeight;

      if (zoneRect.top > 0) {
        wrap.style.position = "absolute";
        wrap.style.top = "0";
        wrap.style.left = "0";
        wrap.style.width = "100%";
        wrap.style.bottom = "";
        wrap.dataset.kbStick = "top";
        return;
      }

      if (railEndInView || zoneRect.bottom <= viewportStick) {
        wrap.style.position = "absolute";
        wrap.style.top = "auto";
        wrap.style.bottom = `${tearH}px`;
        wrap.style.left = "0";
        wrap.style.width = "100%";
        wrap.dataset.kbStick = "bottom";
        return;
      }

      wrap.style.position = "fixed";
      wrap.style.top = "0";
      wrap.style.left = `${zoneRect.left}px`;
      wrap.style.width = `${stripW}px`;
      wrap.style.bottom = "";
      wrap.dataset.kbStick = "fixed";
    };

    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(syncMenuStick);
    };

    syncMenuStick();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    const ro = new ResizeObserver(onScroll);
    ro.observe(zoneEl);
    ro.observe(wrap);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      ro.disconnect();
      cancelAnimationFrame(raf);
      resetWrap();
    };
  }, []);

  return (
    <section
      ref={stripRef}
      className={`cover-2-kb-strip top-CNT${appr ? " appr" : ""}`}
      aria-label="Secciones"
    >
      <div className="cover-2-kb-bg-line" aria-hidden />
      <div className="cover-2-kb-strip__base" aria-hidden />
      <div ref={wrapRef} className="top-CNT-wrap">
        <div className="dc-line_sp" aria-hidden />

        <div className="tp-sns tp-sns--lang">
          <section>
            <div>
              <button
                type="button"
                className="tp-sns__lang-btn"
                aria-pressed={lang === "en"}
                onClick={() => setLang("en")}
              >
                <span className={lang === "en" ? "is-active" : undefined}>EN</span>
              </button>
            </div>
            <div>
              <button
                type="button"
                className="tp-sns__lang-btn"
                aria-pressed={lang === "es"}
                onClick={() => setLang("es")}
              >
                <span className={lang === "es" ? "is-active" : undefined}>ES</span>
              </button>
            </div>
          </section>
        </div>

        <p className="cover-2-kb-strip__grayby">GRAYBY</p>

        <div className="cover-2-kb-strip__logo">
          <Image
            src="/media/marca/logo.png?v=20261213"
            alt={site.name}
            width={2097}
            height={2097}
            sizes="(max-width: 700px) 46vw, 208px"
            className="cover-2-kb-strip__logo-img"
          />
        </div>

        <nav className="tp-menu" aria-label="Contenidos">
          {COVER2_KILL_BLUE_MENU.map((item) => (
            <div key={item.label}>
              <a href={item.href}>
                <span>
                  <p>{item.label}</p>
                </span>
              </a>
            </div>
          ))}
        </nav>

        <div className="tp-sns">
          <p>OFFICIAL</p>
          <section>
            {SNS.map((item) => (
              <div key={item.label}>
                <a href={item.href} target="_blank" rel="noopener noreferrer" aria-label={item.label}>
                  <span>
                    <i className={item.icon} aria-hidden />
                  </span>
                </a>
              </div>
            ))}
          </section>
        </div>

      </div>
    </section>
  );
}
