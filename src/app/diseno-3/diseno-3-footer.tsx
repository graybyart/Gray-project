"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { pick, useLang } from "@/lib/i18n";
import { cloudinaryImageUrl } from "@/lib/cloudinary-image";
import { resolveSocialIcon } from "@/content/social-icons";
import { SocialIcon } from "./social-icon";
import {
  footerBannerHeight,
  footerBannerWidth,
  footerMediaDefaults,
  siteSettingsDefaults,
  type HomeSectionAnchors,
  type SiteFooterMedia,
  type SiteSettings,
} from "@/content/site-settings";
import "./diseno-3-footer.css";

export type Diseno3FooterVariant =
  | "compact"
  | "minimal"
  | "poster"
  | "split"
  | "dark";

const FOOTER_LINKS = [
  { section: "videos", label: "Videos" },
  { section: "books", label: "Libros" },
  { section: "news", label: "Novedades" },
  { href: "/recursos", label: "Recursos" },
] as const;

const SOCIAL_ITEMS = [
  { id: "instagram", label: "Instagram" },
  { id: "x", label: "X" },
  { id: "tiktok", label: "TikTok" },
] as const;

type SocialSettings = SiteSettings["social"];

type FooterBannerLinks = {
  banner1Href: string;
  banner2Href: string;
};

function FooterBannerImage({
  src,
  href,
  label,
}: {
  src: string;
  href: string;
  label: string;
}) {
  const image = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={cloudinaryImageUrl(src, 1000)}
      alt=""
      width={footerBannerWidth}
      height={footerBannerHeight}
      loading="lazy"
      decoding="async"
      className="wb3-footer__banner-img"
    />
  );

  if (!href) {
    return <span className="wb3-footer__banner-link">{image}</span>;
  }

  const external = /^(https?:)?\/\//i.test(href);
  return (
    <a
      className="wb3-footer__banner-link"
      href={href}
      aria-label={label}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {image}
    </a>
  );
}

function FooterBanners({
  stacked = false,
  banner1Url = footerMediaDefaults.footerBanner1Url,
  banner2Url = footerMediaDefaults.footerBanner2Url,
}: {
  stacked?: boolean;
  banner1Url?: string;
  banner2Url?: string;
}) {
  const [links, setLinks] = useState<FooterBannerLinks>({
    banner1Href: "",
    banner2Href: "",
  });

  useEffect(() => {
    let active = true;
    fetch("/api/site-settings/footer", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: FooterBannerLinks | null) => {
        if (!active || !data) return;
        setLinks({
          banner1Href: data.banner1Href ?? "",
          banner2Href: data.banner2Href ?? "",
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  return (
    <div
      className={`wb3-footer__banners${stacked ? " wb3-footer__banners--stacked" : ""}`}
    >
      <FooterBannerImage
        src={banner1Url}
        href={links.banner1Href}
        label="Banner 1"
      />
      <FooterBannerImage
        src={banner2Url}
        href={links.banner2Href}
        label="Banner 2"
      />
    </div>
  );
}

function FooterLogo({
  basePath = "",
  src,
}: {
  basePath?: string;
  src: string;
}) {
  const { lang } = useLang();
  return (
    <a
      className="wb3-footer__logo-link"
      href={`${basePath}#anc-top`}
      data-anchor={basePath ? undefined : "top"}
      aria-label={pick(lang, "Volver arriba", "Back to top")}
    >
      <Image
        src={cloudinaryImageUrl(src, 800)}
        alt="GRAYBY"
        width={744}
        height={271}
        sizes="(max-width: 800px) 62vw, 30rem"
        unoptimized
        className="wb3-footer__logo"
      />
    </a>
  );
}

function FooterNav({
  basePath = "",
  anchors,
}: {
  basePath?: string;
  anchors: HomeSectionAnchors;
}) {
  const { t, lang } = useLang();
  return (
    <nav
      className="wb3-footer__nav"
      aria-label={pick(lang, "Secciones", "Sections")}
    >
      <ul>
        {FOOTER_LINKS.map((item) => {
          const anchor =
            "section" in item ? `#${anchors[item.section]}` : null;
          if (anchor && !basePath) {
            return (
              <li key={item.label}>
                <a href={anchor} data-anchor={anchor}>
                  {t(item.label)}
                </a>
              </li>
            );
          }
          const href = anchor
            ? `${basePath}${anchor}`
            : "href" in item
              ? item.href
              : "/";
          return (
            <li key={item.label}>
              <Link href={href}>{t(item.label)}</Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function FooterSocial({ social }: { social: SocialSettings }) {
  return (
    <div className="wb3-footer__social">
      {SOCIAL_ITEMS.map((item) => {
        const config = social[item.id];
        if (!config.enabled || !config.href.trim()) return null;
        return (
          <a
            key={item.id}
            className="wb3-footer__social-link"
            href={config.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={item.label}
          >
            <SocialIcon id={item.id} />
          </a>
        );
      })}
      {social.custom.map((item, index) => {
        if (!item.enabled || !item.href.trim() || !item.label.trim()) {
          return null;
        }
        const letter =
          Array.from(item.label.trim())[0]?.toUpperCase() ?? "•";
        const icon = resolveSocialIcon(item.icon, item.href, item.label);
        return (
          <a
            key={`custom-${index}-${item.label}`}
            className="wb3-footer__social-link"
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={item.label}
          >
            {icon ? (
              <SocialIcon id={icon} />
            ) : (
              <span className="wb3-footer__social-letter" aria-hidden="true">
                {letter}
              </span>
            )}
          </a>
        );
      })}
    </div>
  );
}

type Diseno3FooterProps = {
  variant?: Diseno3FooterVariant;
  /** Prefijo para los enlaces internos (p. ej. "/" fuera del home). */
  basePath?: string;
  /** Logo de letras editable desde el panel. */
  brandLogoUrl?: string;
  /** Banners del footer (solo variantes que los muestran). */
  footerBanner1Url?: string;
  footerBanner2Url?: string;
  /** Redes sociales configurables desde el panel. */
  social?: SocialSettings;
  /** Anclas editables de las secciones de la home. */
  anchors?: HomeSectionAnchors;
};

/**
 * Footer de Diseño 3 con cinco variantes construidas con los recursos actuales.
 * - compact: banners + logo + navegación 2×2 + redes (por defecto).
 * - minimal: una sola fila, sin banners.
 * - poster: ilustración de fondo grande, texto blanco.
 * - split: logo a la izquierda, navegación y redes a la derecha.
 * - dark: negro con acento amarillo.
 */
export function Diseno3Footer({
  variant = "compact",
  basePath = "",
  brandLogoUrl,
  footerBanner1Url,
  footerBanner2Url,
  social,
  anchors,
}: Diseno3FooterProps) {
  const { lang } = useLang();
  const showBanners = variant === "compact" || variant === "poster";
  const [liveSocial, setLiveSocial] = useState<SocialSettings>(
    social ?? siteSettingsDefaults.social,
  );
  const [liveAnchors, setLiveAnchors] = useState<HomeSectionAnchors>(
    anchors ?? siteSettingsDefaults.sectionAnchors,
  );
  const [liveFooterMedia, setLiveFooterMedia] = useState<
    Partial<SiteFooterMedia>
  >({});

  const effectiveAnchors = anchors ?? liveAnchors;
  const effectiveLogo =
    brandLogoUrl ?? liveFooterMedia.brandLogoUrl ?? footerMediaDefaults.brandLogoUrl;
  const effectiveBanner1 =
    footerBanner1Url ??
    liveFooterMedia.footerBanner1Url ??
    footerMediaDefaults.footerBanner1Url;
  const effectiveBanner2 =
    footerBanner2Url ??
    liveFooterMedia.footerBanner2Url ??
    footerMediaDefaults.footerBanner2Url;

  useEffect(() => {
    const needAnchors = !anchors;
    const needMedia =
      !brandLogoUrl || !footerBanner1Url || !footerBanner2Url;
    if (!needAnchors && !needMedia) return;
    let active = true;
    fetch("/api/site-settings/footer", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then(
        (
          data: {
            sectionAnchors?: HomeSectionAnchors;
            footerMedia?: SiteFooterMedia;
          } | null,
        ) => {
          if (!active || !data) return;
          if (needAnchors && data.sectionAnchors) {
            setLiveAnchors(data.sectionAnchors);
          }
          if (needMedia && data.footerMedia) {
            setLiveFooterMedia(data.footerMedia);
          }
        },
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [anchors, brandLogoUrl, footerBanner1Url, footerBanner2Url]);

  useEffect(() => {
    if (social) return;
    let active = true;
    fetch("/api/site-settings/social", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { social?: SocialSettings } | null) => {
        if (active && data?.social) setLiveSocial(data.social);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [social]);

  return (
    <footer
      className={`wb3-footer wb3-footer--${variant}`}
      aria-label={pick(lang, "Pie de página", "Footer")}
    >
      <div className="wb3-footer__inner">
        {variant === "split" ? (
          <>
            <div className="wb3-footer__brand">
              <FooterLogo basePath={basePath} src={effectiveLogo} />
            </div>
            <div className="wb3-footer__side">
              <div className="wb3-footer__gallery">
                <FooterBanners
                  stacked
                  banner1Url={effectiveBanner1}
                  banner2Url={effectiveBanner2}
                />
              </div>
              <div className="wb3-footer__info">
                <FooterNav basePath={basePath} anchors={effectiveAnchors} />
                <FooterSocial social={liveSocial} />
              </div>
            </div>
          </>
        ) : (
          <>
            {showBanners ? (
              <FooterBanners
                banner1Url={effectiveBanner1}
                banner2Url={effectiveBanner2}
              />
            ) : null}
            <FooterLogo basePath={basePath} src={effectiveLogo} />
            <FooterNav basePath={basePath} anchors={effectiveAnchors} />
            <FooterSocial social={liveSocial} />
          </>
        )}
      </div>
    </footer>
  );
}
