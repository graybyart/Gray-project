import { whatsappUrl } from "@/config/site";
import {
  siteMenuItemIds,
  siteSettingsDefaults,
  type HomeSectionAnchors,
  type SiteMenuItemId,
  type SiteMenuSettings,
} from "@/content/site-settings";
import type { Lang } from "@/lib/i18n";

export type SiteMenuLink = {
  id: SiteMenuItemId;
  label: string;
  href: string;
  /** Ancla para el menú de la home; null en enlaces normales. */
  anchor: string | null;
  external: boolean;
};

/**
 * Enlaces del menú principal. Los textos y las anclas de las secciones se
 * editan desde el panel; los destinos externos siguen fijos.
 */
export function siteMenuLinks(
  menu: SiteMenuSettings,
  lang: Lang,
  whatsappPhone: string = siteSettingsDefaults.whatsappPhone,
  sectionAnchors: HomeSectionAnchors = siteSettingsDefaults.sectionAnchors,
): SiteMenuLink[] {
  const isEn = lang === "en";
  const hashFor = (id: keyof HomeSectionAnchors) => `#${sectionAnchors[id]}`;

  return siteMenuItemIds.map((id) => {
    const item = menu[id] ?? siteSettingsDefaults.menu[id];
    const label = (isEn ? item.labelEn : item.label) || item.label;

    switch (id) {
      case "home":
        return { id, label, href: "/", anchor: "top", external: false };
      case "news": {
        const anchor = hashFor("news");
        return { id, label, href: `/${anchor}`, anchor, external: false };
      }
      case "videos": {
        const anchor = hashFor("videos");
        return { id, label, href: `/${anchor}`, anchor, external: false };
      }
      case "books": {
        const anchor = hashFor("books");
        return { id, label, href: `/${anchor}`, anchor, external: false };
      }
      case "about": {
        const anchor = hashFor("about");
        return { id, label, href: `/${anchor}`, anchor, external: false };
      }
      case "resources":
        return {
          id,
          label,
          href: "/recursos",
          anchor: null,
          external: false,
        };
      case "contact":
        return {
          id,
          label,
          href: whatsappUrl(whatsappPhone),
          anchor: null,
          external: true,
        };
    }
  });
}
