import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const SRC = join(ROOT, ".tmp-wb/src/index.html");
const OUT = join(ROOT, "src/app/diseno-3/windbreaker-markup.ts");

const html = readFileSync(SRC, "utf8");

const start = html.indexOf('<div class="l-outer js-hero-animation"');
const end = html.indexOf('<div class="top_modal">');
if (start < 0 || end < 0) throw new Error("No se encontró el bloque de la home");

let clone = html.slice(start, end).trim();

// Contenido dinámico servido sin extensión por el CMS original.
clone = clone.replace(
  /(?:src|href)="(?:\.\/)?SYS\/CONTENTS\/([^"]+)"/g,
  (_match, name) => `src="/assets/teaser/img/contents/${name}.jpg"`,
);

// Enlaces internos del sitio original -> anclas vacías (no existen en este clon).
clone = clone.replace(/href="(?:\.\/|\/)?(?:news|bddvd|movie|episode|episode02|character)\/?[^"]*"/g, 'href="#"');
clone = clone.replace(/href="(?:music)\/[^"]*"/g, 'href="#"');

// La intro a pantalla completa del original tapaba la página; se elimina.
clone = clone.replace(
  /<div class="p-op">[\s\S]*?(?=<!-- ======================== NAV)/,
  "",
);

// Vídeo de la sección MOVIE PLAY: empieza en 2:14 y dura 15 s.
clone = clone.replaceAll("HPghZ5r9tRc", "PJEPhBL77lk");

// Cabecera sobre el vídeo.
clone = clone.replace(
  /(<div class="l-section l-section--top_movie p-top_movie">\s*<div class="l-section__inner">)/,
  `$1
                        <div class="wb3-movie-head">
                            <h2 class="wb3-movie-title">YOSHITAKA AMANO</h2>
                            <p class="wb3-movie-subtitle">Step into a world where <span class="wb3-movie-highlight">dreams become</span> reality, fantasy takes shape and delicate lines bring <span class="wb3-movie-highlight">extraordinary characters</span> and timeless stories to life</p>
                        </div>`,
);

// El modal del vídeo respeta el minuto 2:14 y corta a los 15 s.
clone = clone.replace(
  /data-modal="youtube:PJEPhBL77lk"(?=>\s*\n\s*<div class="p-top_movie-media__media")/,
  'data-modal="youtube:PJEPhBL77lk:134:15"',
);

// Botón de play centrado, como el del vídeo del héroe.
clone = clone.replace(
  '<div class="p-top_movie-media__text">MOVIE PLAY</div>',
  `<button type="button" class="wb3-movie-play" aria-label="Reproducir vídeo">
                                    <svg viewBox="0 0 57 57" aria-hidden="true"><circle cx="28.5" cy="28.5" r="28.5" fill="currentColor"></circle><path d="M21 39.34V18.06L39.43 28.7Z" fill="#fff"></path></svg>
                                </button>
                                <div class="p-top_movie-media__text">MOVIE PLAY</div>`,
);

// Fuera el botón MORE y su flecha bajo el vídeo.
clone = clone.replace(
  /<div class="p-movie-more_btn">\s*<div class="p-movie-more_btn_txt">MORE<\/div>\s*<a href="#"><\/a>\s*<\/div>\s*/,
  "",
);

// Fuera el footer original: el footer propio se renderiza en React.
clone = clone.replace(
  /<!-- =+ FOOTER =+ -->[\s\S]*?<!-- =+ FOOTER =+ -->\s*/,
  "",
);

// Foto principal del hero (sustituye el carrusel de key visuals original).
clone = clone.replace(
  /<ul class="swiper-wrapper">\s*<li class="swiper-slide"><img src="\/assets\/teaser\/img\/top\/main_7th_catch\.jpg"[\s\S]*?<\/ul>/,
  `<ul class="swiper-wrapper">
                                                <li class="swiper-slide"><img src="/media/diseno2/imagenes-diseno3/2.webp" alt="visual"></li>
                                            </ul>`,
);
// Miniaturas superiores del KV: se mantienen como piezas estáticas.
const kvThumbs = [1, 2, 3]
  .map(
    (index, position) =>
      `<li class="p-kv__image-pagination-list-item swiper-pagination-bullet${
        position === 0 ? " swiper-pagination-bullet-active" : ""
      }"><img src="/assets/teaser/img/top/kv_thumb_${String(index).padStart(2, "0")}.jpg" alt=""></li>`,
  )
  .join("");
clone = clone.replace(
  '<ul class="p-kv__image-pagination-list js-kv-slide-pagination"></ul>',
  `<ul class="p-kv__image-pagination-list">${kvThumbs}</ul>`,
);

// Imagen bajo LIBROS: 7.webp del proyecto.
clone = clone.replace(
  /<img src="\/assets\/teaser\/img\/top\/bnr_illust\.jpg"[^>]*>/g,
  '<img src="/media/diseno2/imagenes-diseno3/7.webp" alt="GRAYBY">',
);
clone = clone.replace(
  'data-modal="img:/assets/teaser/img/top/illust.jpg"',
  'data-modal="img:/media/diseno2/imagenes-diseno3/7.webp"',
);

// Logotipo de marca en lugar del rótulo "WIND BREAKER | SEASON 2".
clone = clone.replace(
  /<img src="\/assets\/teaser\/img\/top\/onair(?:_sp)?\.png" alt="[^"]*"([^>]*)>/g,
  '<img src="/media/logo-alternative/logo-gris.png" alt="WIND BREAKER" data-wb3-brand$1>',
);

// El logo GRAYBY no abre el vídeo del héroe al hacer clic.
clone = clone.replace(
  '<div class="p-header-info__inner" data-modal="youtube:PJEPhBL77lk">',
  '<div class="p-header-info__inner">',
);

// Fuera la tira de noticias: en su lugar, otro botón OFFICIAL X.
clone = clone.replace(
  /<div class="p-header-news">[\s\S]*?<\/ul>\s*<\/div>/,
  `<div class="p-header-list_bnr">
                                    <div class="p-header-list_bnr__item">
                                        <div class="p-header-bnr p-header-bnr--type_01">
                                            <a href="https://twitter.com/windbreakereng" class="p-header-bnr__link" target="_blank" rel="noopener noreferrer">
                                                <div class="p-header-bnr__content">
                                                    <div class="p-header-bnr__icon"><img src="/assets/teaser/img/top/icon_x.png" alt="x"></div>
                                                    <div class="p-header-bnr__text">OFFICIAL X</div>
                                                </div>
                                            </a>
                                        </div>
                                    </div>
                                </div>`,
);

// Redes y libros en los botones bajo el emblema.
const iconInstagram =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"></rect><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"></line></svg>';
const iconTikTok =
  '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.53.02C13.84 0 15.14.01 16.44 0c.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"></path></svg>';
const iconLibros =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"></path></svg>';

const socialButton = (href, label, icon, external = true) => `
                                <div class="p-header-list_bnr">
                                    <div class="p-header-list_bnr__item">
                                        <div class="p-header-bnr p-header-bnr--type_01">
                                            <a href="${href}" class="p-header-bnr__link"${
                                              external
                                                ? ' target="_blank" rel="noopener noreferrer"'
                                                : ""
                                            }>
                                                <div class="p-header-bnr__content">
                                                    <div class="p-header-bnr__icon">${icon}</div>
                                                    <div class="p-header-bnr__text">${label}</div>
                                                </div>
                                            </a>
                                        </div>
                                    </div>
                                </div>`;

clone = clone.replace(
  /<div class="p-header-list_bnr">[\s\S]*?(?=<div class="p-header-list_bnr">\s*<div class="p-header-list_bnr__item">\s*<div class="p-header-bnr p-header-bnr--type_modal">)/,
  socialButton("https://instagram.com/", "OFICIAL INSTAGRAM", iconInstagram) +
    socialButton("https://www.tiktok.com/", "OFICIAL TIK TOK", iconTikTok) +
    socialButton("/diseno-2#libros", "LIBROS", iconLibros, false) +
    "\n                                ",
);

// Bajo el logotipo va el emblema redondo de GRAYBY (sustituye a Crunchyroll).
clone = clone.replace(
  /<div class="p-header-info">\s*<div class="p-header-info__inner watch_now_cr">[\s\S]*?<\/picture>\s*<\/div>\s*<\/div>/,
  `<div class="p-header-info wb3-round-wrap">
                                    <div class="p-header-info__inner">
                                        <img src="/media/marca/logo.png?v=20261213" alt="GRAYBY" class="wb3-round-logo">
                                    </div>
                                </div>
                                <p class="wb3-hero-tagline" data-wb3-tagline></p>`,
);

// Sección NOVEDADES entre el héroe y la introducción.
const newsBanners = [
  { src: "/media/diseno2/imagenes-diseno3/1.webp", tag: "NOVEDAD 01" },
  { src: "/media/diseno2/imagenes-diseno3/3.webp", tag: "NOVEDAD 02" },
  { src: "/media/diseno2/imagenes-diseno3/4.webp", tag: "NOVEDAD 03" },
];
const arrowLeft =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square" aria-hidden="true"><path d="M15 4 7 12l8 8"></path></svg>';
const arrowRight =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="square" aria-hidden="true"><path d="M9 4l8 8-8 8"></path></svg>';

const newsSection = `
                <section class="wb3-news" id="novedades" aria-label="Novedades">
                    <div class="wb3-sep wb3-sep--diamond" aria-hidden="true"></div>
                    <div class="wb3-news__inner">
                        <div class="wb3-news__head">
                            <h2 class="wb3-news__title">NOVEDADES</h2>
                            <div class="wb3-news__nav">
                                <button type="button" class="wb3-news__arrow" data-news-prev aria-label="Novedad anterior">${arrowLeft}</button>
                                <button type="button" class="wb3-news__arrow" data-news-next aria-label="Novedad siguiente">${arrowRight}</button>
                            </div>
                        </div>
                        <div class="wb3-news__viewport">
                            <ul class="wb3-news__track">
${newsBanners
  .map(
    (item) => `                                <li class="wb3-news__slide">
                                    <a class="wb3-news__banner" href="#">
                                        <span class="wb3-news__media"><img src="${item.src}" alt="${item.tag}"></span>
                                    </a>
                                </li>`,
  )
  .join("\n")}
                            </ul>
                        </div>
                    </div>
                </section>

`;

// Sección VIDEOS EXCLUSIVOS: mismo fondo y tipografía que STAFF & CAST.
const videoPosters = [4, 5, 6].map(
  (index) => `/media/diseno2/imagenes-diseno3/${index}.webp`,
);
/* Palabras normales: el espaciado entre letras se aplica desde el CSS. */
const videosTitle = "VIDEOS EXCLUSIVOS";
const videoModals = JSON.stringify([
  "video:/media/videos/muestra.mp4",
  "video:/media/videos/muestra.mp4",
  "video:/media/videos/muestra.mp4",
]);

const videosSection = `
                <section class="wb3-videos" id="videos" aria-label="Videos exclusivos">
                    <div class="wb3-videos__inner">
                        <div class="p-top_staff-title js-animation">
                            <h2 class="p-top_staff-title__inner">${videosTitle}</h2>
                        </div>
                        <p class="wb3-videos__subtitle">Contenido anticipado de <span class="wb3-videos__highlight">TIKTOK</span></p>
                        <div class="wb3-vc" data-posters='${JSON.stringify(videoPosters)}' data-modals='${videoModals}' data-index="0">
                            <div class="wb3-vc__stage">
                                <div class="wb3-vc__side wb3-vc__side--prev2" aria-hidden="true"><img data-vc-prev2-img src="${videoPosters[1]}" alt=""></div>
                                <div class="wb3-vc__side wb3-vc__side--prev" aria-hidden="true"><img data-vc-prev-img src="${videoPosters[2]}" alt=""></div>
                                <button type="button" class="wb3-vc__arrow wb3-vc__arrow--prev" data-vc-prev aria-label="Vídeo anterior">${arrowLeft}</button>
                                <div class="wb3-vc__poster">
                                    <img data-vc-img src="${videoPosters[0]}" alt="Vídeo exclusivo">
                                    <button type="button" class="wb3-vc__play" data-modal="video:/media/videos/muestra.mp4" aria-label="Reproducir vídeo">
                                        <svg viewBox="0 0 57 57" aria-hidden="true"><circle cx="28.5" cy="28.5" r="28.5" fill="currentColor"></circle><path d="M21 39.34V18.06L39.43 28.7Z" fill="#fff"></path></svg>
                                    </button>
                                </div>
                                <button type="button" class="wb3-vc__arrow wb3-vc__arrow--next" data-vc-next aria-label="Vídeo siguiente">${arrowRight}</button>
                                <div class="wb3-vc__side wb3-vc__side--next" aria-hidden="true"><img data-vc-next-img src="${videoPosters[1]}" alt=""></div>
                                <div class="wb3-vc__side wb3-vc__side--next2" aria-hidden="true"><img data-vc-next2-img src="${videoPosters[2]}" alt=""></div>
                            </div>
                        </div>
                        <div class="wb3-videos__footer">
                            <a class="wb3-videos__more" href="https://www.tiktok.com/" target="_blank" rel="noopener noreferrer">
                                <span>MAS</span>
                                <svg viewBox="0 0 32 16" aria-hidden="true"><path d="M2 8H28M21 2l7 6-7 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"></path></svg>
                            </a>
                        </div>
                    </div>
                </section>

`;

const landsideSlot = `                <div id="wb3-landside-slot"></div>

`;

clone = clone.replace(
  '<main class="l-main l-main--top">',
  newsSection +
    videosSection +
    landsideSlot +
    '            <main class="l-main l-main--top">',
);

// Secciones retiradas a petición: INTRO, STORY y EPISODES.
// Se conserva la sección MOVIE («MOVIE PLAY»).
for (const name of ["INTRO", "STORY"]) {
  clone = clone.replace(
    new RegExp(
      `<!-- =+ ${name} =+ -->[\\s\\S]*?<!-- =+ ${name} =+ -->\\s*`,
      "g",
    ),
    "",
  );
}
clone = clone.replace(
  /<!-- =+ episode =+ -->[\s\S]*?<!-- =+ episode =+ -->\s*/g,
  "",
);

// Todo lo que queda bajo MOVIE (staff, personajes, música) se retira;
// el footer vive fuera de <main> y se conserva intacto.
clone = clone.replace(
  /(<div class="l-section l-section--top_movie p-top_movie">[\s\S]*?<!-- =+ MOVIE =+ -->)[\s\S]*?(<\/main>)/,
  "$1\n            $2",
);

// Sus enlaces del menú también dejan de existir.
for (const label of [
  "INTRODUCTION",
  "STORY",
  "EPISODES",
  "STAFF&CAST",
  "CHARACTERS",
]) {
  clone = clone.replace(
    new RegExp(
      `\\s*<li class="l-nav_page__list-item js-nav_item">\\s*<a[^>]*>\\s*<div class="l-nav_page__link-text">${label}</div>\\s*</a>\\s*</li>`,
      "g",
    ),
    "",
  );
}

// Atributos booleanos sin valor rompen la hidratación de React.
clone = clone.replace(/\sdata-page-top(?=[\s>])/g, "");

// El botón de la ilustración conserva data-modal para el visor propio.
const banner = `<div class="wb3-notice">Clon de <strong>windbreaker-anime.com</strong> — Diseño 3</div>`;

const file = `/* Generado por scripts/windbreaker/build-markup.mjs — no editar a mano. */
export const WINDBREAKER_NOTICE = ${JSON.stringify(banner)};

export const WINDBREAKER_HTML = ${JSON.stringify(clone)};
`;

writeFileSync(OUT, file);
console.log(`markup: ${(clone.length / 1024).toFixed(0)} KB -> ${OUT}`);
