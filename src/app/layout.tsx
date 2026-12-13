import type { Metadata, Viewport } from "next";
import {
  Archivo_Black,
  Barlow_Condensed,
  BBH_Bogle,
  Changa_One,
  Inter,
  Lexend,
  Oswald,
  Outfit,
} from "next/font/google";
import { site } from "@/config/site";
import { LangProvider } from "@/lib/i18n";
import { LangSwitcher } from "@/components/layout/lang-switcher";
import { FaviconSync } from "@/components/layout/favicon-sync";
import { WhatsappTab } from "@/components/layout/whatsapp-tab";
import {
  ConsentAnalytics,
  CookieConsentProvider,
} from "@/components/cookie-consent";
import { JsonLd, siteJsonLd } from "@/components/seo/json-ld";
import "./fonts-latin.css";
import "./globals.css";

/* Design system Gray — Barlow Condensed (display) + Inter (cuerpo). */

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

/** majieku.com — Lexend para los enlaces del footer. */
const lexend = Lexend({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  display: "swap",
  variable: "--font-lexend",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["700", "800"],
  display: "swap",
  variable: "--font-barlow-condensed",
});

/** nabetama — Archivo Black para la barra superior (TOP / NEWS / MOVIE). */
const archivoBlack = Archivo_Black({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  variable: "--font-archivo-black",
});

/** greatpretender.jp — Oswald 700 (menú / títulos en inglés). */
const oswald = Oswald({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "700"],
  display: "swap",
  variable: "--font-oswald",
});

/** GRAYBY del hero: Changa One (Google Fonts). */
const changaOne = Changa_One({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  variable: "--font-changa-one",
});

const outfit = Outfit({
  subsets: ["latin", "latin-ext"],
  weight: ["800"],
  display: "swap",
  variable: "--font-outfit",
});

const bbhBogle = BBH_Bogle({
  subsets: ["latin"],
  weight: "400",
  display: "swap",
  variable: "--font-bbh-bogle",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: site.shortName,
    template: `%s · ${site.shortName}`,
  },
  description: site.description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "es_ES",
    url: site.url,
    siteName: site.wordmark,
    title: "GRAYBY — Dibujo, libros y recursos",
    description: "Explorá la obra, los libros y los recursos de Grayby.",
    images: [
      {
        url: "/og/home.jpg",
        width: 1200,
        height: 630,
        alt: "GRAYBY — Dibujo, libros y recursos",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GRAYBY — Dibujo, libros y recursos",
    description: "Explorá la obra, los libros y los recursos de Grayby.",
    images: ["/og/home.jpg"],
  },
  robots: { index: true, follow: true },
  icons: {
    icon: [{ url: "/api/favicon", sizes: "any" }],
    shortcut: "/api/favicon",
    apple: "/api/favicon",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: site.themeColor,
};

/** Snippet oficial del Whop Pixel. Debe ir en el <head> de todas las páginas. */
const WHOP_PIXEL = `!function(w,d,s,u,n,a,b){if(w[n])return;a=w[n]={q:[],t:+new Date,s:[],o:u,track:function(){a.q.push([+new Date].concat([].slice.call(arguments)))},setScope:function(){a.s=[].slice.call(arguments).filter(function(x){return typeof x==="string"});a.q.push([+new Date,"setScope"].concat(a.s))},scope:function(){var c=[].slice.call(arguments);return{track:function(){a.q.push([+new Date].concat([].slice.call(arguments)).concat([{__scope:c}]))}}}};b=d.createElement(s);b.async=1;b.src=u+"/s.js";d.getElementsByTagName(s)[0].parentNode.insertBefore(b,d.getElementsByTagName(s)[0])}(window,document,"script","https://t.whop.tw","whop");whop.setScope("biz_lHmKERjuSxH1U1");whop.track("page");`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      data-scroll-behavior="smooth"
      className={`${inter.variable} ${barlowCondensed.variable} ${oswald.variable} ${outfit.variable} ${bbhBogle.variable} ${changaOne.variable} ${archivoBlack.variable} ${lexend.variable} h-full antialiased`}
    >
      <head>
        <script
          id="whop-pixel"
          dangerouslySetInnerHTML={{
            __html: `window.addEventListener("load",function(){${WHOP_PIXEL}},{once:true});`,
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">
        <FaviconSync />
        <JsonLd data={siteJsonLd()} />
        <LangProvider>
          <CookieConsentProvider>
            <LangSwitcher />
            {children}
            <WhatsappTab />
            <ConsentAnalytics />
          </CookieConsentProvider>
        </LangProvider>
      </body>
    </html>
  );
}
