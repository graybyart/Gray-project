-- Inicialización completa de la base nueva de GRAYBY (Supabase).
-- Pegar todo este archivo en el SQL Editor de Supabase y ejecutarlo una vez.
-- Es idempotente: se puede volver a ejecutar sin duplicar datos.

-- ============================================================================
-- site_settings.sql
-- ============================================================================
-- Configuraciones editables del sitio (panel → Configuraciones).
-- Ejecutar una vez en el SQL Editor de Supabase.

create table if not exists public.site_settings (
  id integer primary key default 1,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint site_settings_single_row check (id = 1)
);

insert into public.site_settings (id, data)
values (1, '{}'::jsonb)
on conflict (id) do nothing;

-- Imágenes editables: logos de marca, menú, fondos de secciones,
-- carrusel About y banners del footer.
-- Las claves usadas por la app:
--   logo-letters  (logo GRAYBY con letras)
--   logo-round    (logo redondo / emblema)
--   menu-1 … menu-6
--   bg-novedades, bg-videos, bg-libros, bg-about
--   about-1 … about-6
--   footer-1, footer-2
-- `key` es texto libre: los logos nuevos se crean como filas cuando se sube
-- la imagen desde el panel; no hace falta alterar ninguna columna.
create table if not exists public.site_media (
  key text primary key,
  content_type text not null,
  image bytea not null,
  updated_at timestamptz not null default now()
);

create index if not exists site_media_updated_at_idx
  on public.site_media (updated_at desc);

-- El acceso público pasa por /api/site-media/[key] con la service role.
alter table public.site_settings enable row level security;
alter table public.site_media enable row level security;

-- ============================================================================
-- home_hero.sql
-- ============================================================================
-- Panel /panel — medios del hero de la home.
-- Pega este archivo en el SQL Editor de Supabase y ejecútalo una vez.

create table if not exists public.home_hero (
  slot text primary key,
  content_type text not null,
  image bytea not null,
  updated_at timestamptz not null default now()
);

alter table public.home_hero enable row level security;

drop policy if exists "lectura publica del hero de la home" on public.home_hero;

create policy "lectura publica del hero de la home"
on public.home_hero
for select
to anon, authenticated
using (true);

grant select on public.home_hero to anon, authenticated;

create table if not exists public.home_hero_config (
  id int primary key default 1 check (id = 1),
  video_youtube text not null default '',
  banner_href text not null default '',
  updated_at timestamptz not null default now()
);

-- Migración para instalaciones que ya tenían la tabla sin el enlace del banner.
alter table public.home_hero_config
  add column if not exists banner_href text not null default '';

alter table public.home_hero_config enable row level security;

drop policy if exists "lectura publica de la config del hero" on public.home_hero_config;

create policy "lectura publica de la config del hero"
on public.home_hero_config
for select
to anon, authenticated
using (true);

grant select on public.home_hero_config to anon, authenticated;

insert into public.home_hero_config (id, video_youtube, banner_href)
values (1, '', '')
on conflict (id) do nothing;

-- ============================================================================
-- hero_panels.sql
-- ============================================================================
-- Pega este archivo en el SQL Editor de Supabase y ejecútalo una vez.
-- Las tres fotos del hero viven en public.hero_panels.
-- La escritura la hace el servidor con la clave secret (pasa por encima de RLS).
-- La lectura pública permite que el sitio muestre las imágenes.

create table if not exists public.hero_panels (
  slot text primary key check (slot in ('left', 'center', 'right')),
  content_type text not null,
  image bytea not null,
  updated_at timestamptz not null default now()
);

create or replace function public.hero_panels_touch()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists hero_panels_touch on public.hero_panels;

create trigger hero_panels_touch
before update on public.hero_panels
for each row
execute function public.hero_panels_touch();

alter table public.hero_panels enable row level security;

drop policy if exists "lectura publica del hero" on public.hero_panels;

create policy "lectura publica del hero"
on public.hero_panels
for select
to anon, authenticated
using (true);

grant select on public.hero_panels to anon, authenticated;

-- Configuración de la portada (animación, líneas, velo, trama, partículas).
-- Ejecutá este bloque si la tabla todavía no existe.

create table if not exists public.hero_config (
  id int primary key default 1 check (id = 1),
  hero_animation int not null default 3,
  divider_width int not null default 10,
  particles boolean not null default true,
  veil boolean not null default true,
  halftone boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.hero_config enable row level security;

drop policy if exists "lectura publica de la portada" on public.hero_config;

create policy "lectura publica de la portada"
on public.hero_config
for select
to anon, authenticated
using (true);

grant select on public.hero_config to anon, authenticated;

alter table public.hero_config
  add column if not exists banner_mode text not null default 'pattern',
  add column if not exists banner_pattern text not null default 'dots',
  add column if not exists banner_color text not null default 'surface',
  add column if not exists banner_base text not null default '110,110,115',
  add column if not exists banner_positions text not null default 'center,center,center',
  add column if not exists banner_links text not null default '["","",""]',
  add column if not exists banner_motion boolean not null default false,
  add column if not exists banner_direction text not null default 'off',
  add column if not exists banner_shade int not null default 0,
  add column if not exists banner_tile int not null default 48,
  add column if not exists banner_gap int not null default 0,
  add column if not exists banner_speed int not null default 16,
  add column if not exists banner_frame text not null default 'classic',
  add column if not exists banner_shadow text not null default 'hard',
  add column if not exists banner_frame_color text not null default '255,255,255',
  add column if not exists banner_hover text not null default 'shake',
  add column if not exists banda1_speed int not null default 16,
  add column if not exists banda1_size int not null default 100,
  add column if not exists banda1_top int not null default 45,
  add column if not exists banda1_tilt int not null default -28,
  add column if not exists banda1_opacity int not null default 92,
  add column if not exists banda1_bright int not null default 100,
  add column if not exists banda2_speed int not null default 16,
  add column if not exists banda2_size int not null default 100,
  add column if not exists banda2_top int not null default 110,
  add column if not exists banda2_tilt int not null default -28,
  add column if not exists banda2_opacity int not null default 92,
  add column if not exists banda2_bright int not null default 100,
  add column if not exists libros_lead text not null default 'Conseguí la edición completa o elegí los temas que más te interesen.',
  add column if not exists libros_stories text not null default '[]',
  add column if not exists libros_heading text not null default '{}',
  add column if not exists logo_animation int not null default 3,
  add column if not exists cover_option int not null default 1,
  add column if not exists cover2_logo text not null default 'cruce',
  add column if not exists cover2_stack boolean not null default false,
  add column if not exists cover2_menu text not null default '[]',
  add column if not exists cover2_slides int not null default 1,
  add column if not exists cover2_slide_motion text not null default 'fundido',
  add column if not exists cover2_slide_every int not null default 0;

create table if not exists public.hero_banners (
  slot text primary key check (slot in ('1', '2', '3', 'bg', 'tile', 'banda1', 'banda2', 'tema1', 'tema2', 'tema3', 'tema4', 'tema5', 'cubo1', 'cubo2', 'cubo3', 'cubo4', 'cubo5', 'profesor', 'librosbg', 'librostile', 'logo', 'portada2', 'portada22', 'portada23', 'portada24', 'portada25', 'portada26', 'logotop')),
  content_type text not null,
  image bytea not null,
  updated_at timestamptz not null default now()
);

alter table public.hero_banners enable row level security;

drop policy if exists "lectura publica de banners" on public.hero_banners;

create policy "lectura publica de banners"
on public.hero_banners
for select
to anon, authenticated
using (true);

grant select on public.hero_banners to anon, authenticated;

alter table public.hero_banners drop constraint if exists hero_banners_slot_check;

alter table public.hero_banners
  add constraint hero_banners_slot_check
  check (slot in ('1', '2', '3', 'bg', 'tile', 'banda1', 'banda2', 'tema1', 'tema2', 'tema3', 'tema4', 'tema5', 'cubo1', 'cubo2', 'cubo3', 'cubo4', 'cubo5', 'profesor', 'librosbg', 'librostile', 'logo', 'portada2', 'portada22', 'portada23', 'portada24', 'portada25', 'portada26', 'logotop'));

-- ============================================================================
-- landside_books.sql
-- ============================================================================
-- Panel / Libros: portadas, fichas y páginas de detalle del carrusel LIBROS.
-- Pega este archivo en el SQL Editor de Supabase y ejecútalo una vez.
-- Es idempotente: se puede volver a ejecutar sin duplicar nada.

create table if not exists public.landside_books (
  id bigserial primary key,
  position integer not null default 0,
  slug text not null default '',
  -- Enlaces anteriores del libro: redirigen a la ficha actual.
  previous_slugs jsonb not null default '[]'::jsonb,
  title text not null default '',
  detail text not null default '',
  detail_title text not null default '',
  detail_subtitle text not null default '',
  seo_title text not null default '',
  seo_description text not null default '',
  image_url text not null default '',
  content_type text,
  image bytea,
  code text not null default '',
  note text not null default '',
  price integer not null default 0,
  discount integer,
  vertical boolean not null default true,
  topics jsonb not null default '[]'::jsonb,
  end_eyebrow text not null default '',
  end_title text not null default '',
  end_description text not null default '',
  end_topics jsonb not null default '[]'::jsonb,
  end_price_ars text not null default '',
  end_price_usd text not null default '',
  -- Planes de Whop (`plan_…`) ARS/USD en JSON para el checkout de la ficha.
  end_checkout_url text not null default '',
  end_buy_url_ars text not null default '',
  end_buy_url_usd text not null default '',
  updated_at timestamptz not null default now()
);

-- Migración para instalaciones que ya tenían la tabla.
alter table public.landside_books
  add column if not exists slug text not null default '';
alter table public.landside_books
  add column if not exists previous_slugs jsonb not null default '[]'::jsonb;
alter table public.landside_books
  add column if not exists detail_title text not null default '';
alter table public.landside_books
  add column if not exists detail_subtitle text not null default '';
alter table public.landside_books
  add column if not exists seo_title text not null default '';
alter table public.landside_books
  add column if not exists seo_description text not null default '';
alter table public.landside_books
  add column if not exists end_eyebrow text not null default '';
alter table public.landside_books
  add column if not exists end_title text not null default '';
alter table public.landside_books
  add column if not exists end_description text not null default '';
alter table public.landside_books
  add column if not exists end_topics jsonb not null default '[]'::jsonb;
alter table public.landside_books
  add column if not exists end_price_ars text not null default '';
alter table public.landside_books
  add column if not exists end_price_usd text not null default '';
alter table public.landside_books
  add column if not exists end_checkout_url text not null default '';
alter table public.landside_books
  add column if not exists end_buy_url_ars text not null default '';
alter table public.landside_books
  add column if not exists end_buy_url_usd text not null default '';

create index if not exists landside_books_position_idx
  on public.landside_books (position);

-- Enlace limpio de los libros que ya existían: completa vacíos, normaliza y
-- resuelve duplicados antes de exigir unicidad. El slug es editable desde el panel.
do $$
declare
  rec record;
  base text;
  candidate text;
  n integer;
begin
  for rec in
    select id, slug, title
    from public.landside_books
    order by position, id
  loop
    base := coalesce(nullif(trim(rec.slug), ''), rec.title, '');
    base := trim(both '-' from lower(regexp_replace(base, '[^a-zA-Z0-9]+', '-', 'g')));
    if base = '' then
      base := 'libro-' || rec.id;
    end if;
    candidate := base;
    n := 2;
    while exists (
      select 1
      from public.landside_books
      where slug = candidate and id <> rec.id
    ) loop
      candidate := base || '-' || n;
      n := n + 1;
    end loop;
    if candidate <> rec.slug then
      update public.landside_books set slug = candidate where id = rec.id;
    end if;
  end loop;
end $$;

create unique index if not exists landside_books_slug_key
  on public.landside_books (slug);

alter table public.landside_books enable row level security;

drop policy if exists "lectura publica de los libros" on public.landside_books;

create policy "lectura publica de los libros"
on public.landside_books
for select
to anon, authenticated
using (true);

grant select on public.landside_books to anon, authenticated;

-- El panel escribe con la clave secret del servidor, que no pasa por RLS.
grant all on public.landside_books to service_role;
grant usage, select on sequence public.landside_books_id_seq to service_role;

-- Multimedia del slide 1 y de las dos piezas destacadas.
create table if not exists public.book_media (
  id bigserial primary key,
  book_id bigint not null references public.landside_books(id) on delete cascade,
  slot text not null check (slot in ('gallery', 'feature1', 'feature2', 'topic', 'endImage')),
  position integer not null default 0,
  media_type text not null check (media_type in ('image', 'video')),
  url text not null default '',
  content_type text,
  bytes bytea,
  updated_at timestamptz not null default now()
);

-- Imágenes propias de cada tema (carrusel del slide 2).
alter table public.book_media
  add column if not exists topic_index integer not null default 0;

alter table public.book_media drop constraint if exists book_media_slot_check;
alter table public.book_media
  add constraint book_media_slot_check
  check (slot in ('gallery', 'feature1', 'feature2', 'topic', 'endImage'));

create index if not exists book_media_book_idx
  on public.book_media (book_id);

alter table public.book_media enable row level security;

drop policy if exists "lectura publica de la multimedia de libros" on public.book_media;

create policy "lectura publica de la multimedia de libros"
on public.book_media
for select
to anon, authenticated
using (true);

grant select on public.book_media to anon, authenticated;
grant all on public.book_media to service_role;
grant usage, select on sequence public.book_media_id_seq to service_role;

-- Punto de partida: los nueve libros que ya muestra el carrusel.
-- Solo se insertan si la tabla está vacía (no pisa lo que hayas configurado).
insert into public.landside_books
  (position, slug, title, detail, image_url, code, note, price, discount, vertical, topics)
select
  v.position,
  v.slug,
  v.title,
  'Aprende los principios esenciales del dibujo desde cero. Descubre cómo observar, construir formas, comprender las proporciones y dar volumen a tus ilustraciones. Una guía práctica para desarrollar tus habilidades y ganar confianza en cada trazo.',
  v.image_url,
  v.code,
  v.note,
  v.price,
  v.discount,
  v.vertical,
  '[
    {"title": "Introducción al dibujo", "subtitle": "", "from": 4, "to": 9},
    {"title": "Materiales y herramientas", "subtitle": "", "from": 10, "to": 17},
    {"title": "El lenguaje de las líneas", "subtitle": "", "from": 18, "to": 25},
    {"title": "Formas y construcción", "subtitle": "", "from": 26, "to": 35}
  ]'::jsonb
from (values
  (0, 'window-seat', 'Window Seat', '/media/diseno2/imagenes-diseno3/1.webp', 'LS 201', 'Gate 04. Boarding soon.', 985, null::integer, false),
  (1, 'carry-on', 'Carry-On', '/media/diseno2/imagenes-diseno3/3.webp', 'LS 203', 'One bag. No plans.', 680, 30, false),
  (2, 'red-eye', 'Red-Eye', '/media/diseno2/imagenes-diseno3/2.webp', 'LS 207', 'Landed 05:40. Still dreaming.', 365, null, true),
  (3, 'duty-free', 'Duty Free', '/media/diseno2/imagenes-diseno3/4.webp', 'LS 211', 'Last call at the gate.', 850, 20, true),
  (4, 'layover', 'Layover', '/media/diseno2/imagenes-diseno3/5.webp', 'LS 214', 'Three hours. Still waiting.', 395, null, true),
  (5, 'arrivals-hall', 'Arrivals Hall', '/media/diseno2/imagenes-diseno3/6.webp', 'LS 218', 'Someone is waiting.', 590, 15, true),
  (6, 'final-call', 'Final Call', '/media/diseno2/imagenes-diseno3/7.webp', 'LS 222', 'Doors closing now.', 500, null, false),
  (7, 'lost-luggage', 'Lost Luggage', '/media/diseno2/imagenes-diseno3/1.webp', 'LS 226', 'Left behind on belt 04.', 335, null, false),
  (8, 'home-time', 'Home Time', '/media/diseno2/imagenes-diseno3/2.webp', 'LS 230', 'Welcome home. Mind the gap.', 520, 10, true)
) as v(position, slug, title, image_url, code, note, price, discount, vertical)
where not exists (select 1 from public.landside_books);

-- ============================================================================
-- news_banners.sql
-- ============================================================================
-- Panel / Novedades: contenido editorial de los banners de la home.
-- Pega este archivo en el SQL Editor de Supabase y ejecútalo una vez.
-- Es idempotente: se puede volver a ejecutar sin duplicar nada.

create table if not exists public.news_banners (
  id bigserial primary key,
  position integer not null default 0,
  title text not null default '',
  subtitle text not null default '',
  href text not null default '',
  image_url text not null default '',
  content_type text,
  image bytea,
  updated_at timestamptz not null default now()
);

-- Migración para instalaciones que ya tenían la tabla sin URL de imagen.
alter table public.news_banners
  add column if not exists image_url text not null default '';

create index if not exists news_banners_position_idx
  on public.news_banners (position);

alter table public.news_banners enable row level security;

drop policy if exists "lectura publica de las novedades" on public.news_banners;

create policy "lectura publica de las novedades"
on public.news_banners
for select
to anon, authenticated
using (true);

grant select on public.news_banners to anon, authenticated;

-- El panel escribe con la clave secret del servidor, que no pasa por RLS.
grant all on public.news_banners to service_role;
grant usage, select on sequence public.news_banners_id_seq to service_role;

-- Banners de partida: los tres que ya usa el diseño, con sus imágenes del proyecto.
-- Solo se insertan si la tabla está vacía (no pisa lo que hayas configurado).
insert into public.news_banners (position, title, subtitle, href, image_url)
select v.position, v.title, v.subtitle, v.href, v.image_url
from (values
  (0, '', '', '', '/media/diseno2/imagenes-diseno3/1.webp'),
  (1, '', '', '', '/media/diseno2/imagenes-diseno3/3.webp'),
  (2, '', '', '', '/media/diseno2/imagenes-diseno3/4.webp')
) as v(position, title, subtitle, href, image_url)
where not exists (select 1 from public.news_banners);

-- ============================================================================
-- promotions.sql
-- ============================================================================
-- Panel / Promociones: avisos de entrada con imagen, título y descripción.
-- Varias filas: cada promoción es una tarjeta en el panel y, si hay más de una
-- activa, la home muestra una al azar.
-- Pega este archivo en el SQL Editor de Supabase y ejecútalo una vez.
-- Es idempotente: también sirve para actualizar instalaciones antiguas.

create table if not exists public.promotions (
  id integer primary key,
  enabled boolean not null default false,
  title text not null default '',
  description text not null default '',
  image_url text not null default '',
  content_type text,
  image bytea,
  confetti boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Instalaciones antiguas: añade la columna del confeti si no existe.
alter table public.promotions
  add column if not exists confetti boolean not null default false;

-- Quita la restricción antigua de fila única (id = 1) y deja que el id
-- se genere automáticamente para cada promoción nueva.
alter table public.promotions drop constraint if exists promotions_id_check;
alter table public.promotions alter column id drop default;
create sequence if not exists public.promotions_id_seq;
alter table public.promotions alter column id set default nextval('public.promotions_id_seq');
alter sequence public.promotions_id_seq owned by public.promotions.id;
select setval(
  'public.promotions_id_seq',
  (select coalesce(max(id), 1) from public.promotions)
);

alter table public.promotions enable row level security;

drop policy if exists "lectura publica de la promocion" on public.promotions;
create policy "lectura publica de la promocion"
on public.promotions
for select
to anon, authenticated
using (true);

grant select on public.promotions to anon, authenticated;
grant all on public.promotions to service_role;

-- Si la tabla está vacía, deja una promoción desactivada para empezar.
insert into public.promotions (enabled)
select false
where not exists (select 1 from public.promotions);

-- ============================================================================
-- exclusive_videos.sql
-- ============================================================================
-- Panel / Videos exclusivos: carrusel de VIDEOS EXCLUSIVOS de la home.
-- Pega este archivo en el SQL Editor de Supabase y ejecútalo una vez.
-- Es idempotente: se puede volver a ejecutar sin duplicar nada.

create table if not exists public.exclusive_videos (
  id bigserial primary key,
  position integer not null default 0,
  poster_url text not null default '',
  poster_content_type text,
  poster bytea,
  video_url text not null default '',
  video_content_type text,
  video bytea,
  updated_at timestamptz not null default now()
);

create index if not exists exclusive_videos_position_idx
  on public.exclusive_videos (position);

alter table public.exclusive_videos enable row level security;

drop policy if exists "lectura publica de los videos" on public.exclusive_videos;

create policy "lectura publica de los videos"
on public.exclusive_videos
for select
to anon, authenticated
using (true);

grant select on public.exclusive_videos to anon, authenticated;

-- El panel escribe con la clave secret del servidor, que no pasa por RLS.
grant all on public.exclusive_videos to service_role;
grant usage, select on sequence public.exclusive_videos_id_seq to service_role;

-- Punto de partida: los tres pósters y el vídeo que ya usa el diseño.
-- Solo se insertan si la tabla está vacía (no pisa lo que hayas configurado).
insert into public.exclusive_videos (position, poster_url, video_url)
select v.position, v.poster_url, v.video_url
from (values
  (0, '/media/diseno2/imagenes-diseno3/4.webp', '/media/videos/muestra.mp4'),
  (1, '/media/diseno2/imagenes-diseno3/5.webp', '/media/videos/muestra.mp4'),
  (2, '/media/diseno2/imagenes-diseno3/6.webp', '/media/videos/muestra.mp4')
) as v(position, poster_url, video_url)
where not exists (select 1 from public.exclusive_videos);

-- ============================================================================
-- resources.sql
-- ============================================================================
-- Panel / Recursos: artículos públicos en /recursos.
-- Pega este archivo en el SQL Editor de Supabase y ejecútalo una vez.
-- Es idempotente: se puede volver a ejecutar sin duplicar nada.

create table if not exists public.resources (
  id bigserial primary key,
  slug text not null unique,
  title text not null default '',
  seo_title text not null default '',
  seo_description text not null default '',
  excerpt text not null default '',
  body text not null default '',
  cover_url text not null default '',
  cover_content_type text,
  cover_image bytea,
  attachments jsonb not null default '[]'::jsonb,
  published boolean not null default true,
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Ficheros subidos desde el editor (imágenes del cuerpo y PDFs).
-- Son inmutables: cada subida crea una fila nueva y se sirve con caché eterna.
create table if not exists public.resource_assets (
  id bigserial primary key,
  kind text not null default 'image',
  filename text not null default '',
  content_type text not null default 'application/octet-stream',
  storage_path text,
  bytes bytea,
  size bigint not null default 0,
  created_at timestamptz not null default now()
);

-- Migración para instalaciones que ya tenían la tabla sin almacenamiento externo.
alter table public.resource_assets
  add column if not exists storage_path text;

-- Migración para instalaciones que ya tenían la tabla sin campos SEO.
alter table public.resources
  add column if not exists seo_title text not null default '';
alter table public.resources
  add column if not exists seo_description text not null default '';

create index if not exists resources_published_idx
  on public.resources (published, published_at desc);

alter table public.resources enable row level security;
alter table public.resource_assets enable row level security;

drop policy if exists "lectura publica de los recursos" on public.resources;
create policy "lectura publica de los recursos"
on public.resources
for select
to anon, authenticated
using (published = true);

grant select on public.resources to anon, authenticated;
grant select on public.resource_assets to anon, authenticated;

-- El panel escribe con la clave secret del servidor, que no pasa por RLS.
grant all on public.resources to service_role;
grant all on public.resource_assets to service_role;
grant usage, select on sequence public.resources_id_seq to service_role;
grant usage, select on sequence public.resource_assets_id_seq to service_role;

-- ============================================================================
-- media_storage.sql
-- ============================================================================
-- Medios públicos en Cloudinary (panel → medios directos, sin /api).
-- Pega este archivo en el SQL Editor de Supabase y ejecútalo una vez.
-- Es idempotente: se puede volver a ejecutar sin duplicar nada.
--
-- Las tablas que ya tenían columna de URL (libros, novedades, promociones,
-- vídeos, recursos) no necesitan cambios: la URL pública se guarda en esa
-- columna y las columnas binarias quedan vacías.
--
-- Estas cuatro tablas no tenían URL: se agrega `media_url` y se permite que
-- las columnas binarias queden nulas cuando la imagen vive en el almacenamiento externo (Cloudinary).

do $$
begin
  if to_regclass('public.home_hero') is not null then
    alter table public.home_hero add column if not exists media_url text not null default '';
    alter table public.home_hero alter column image drop not null;
    alter table public.home_hero alter column content_type drop not null;
  end if;

  if to_regclass('public.site_media') is not null then
    alter table public.site_media add column if not exists media_url text not null default '';
    alter table public.site_media alter column image drop not null;
    alter table public.site_media alter column content_type drop not null;
  end if;

  if to_regclass('public.hero_panels') is not null then
    alter table public.hero_panels add column if not exists media_url text not null default '';
    alter table public.hero_panels alter column image drop not null;
    alter table public.hero_panels alter column content_type drop not null;
  end if;

  if to_regclass('public.hero_banners') is not null then
    alter table public.hero_banners add column if not exists media_url text not null default '';
    alter table public.hero_banners alter column image drop not null;
    alter table public.hero_banners alter column content_type drop not null;
  end if;
end $$;

-- ============================================================================
-- permisos_service_role.sql
-- ============================================================================
-- Permisos para que el servidor (clave secret / service_role) pueda leer y
-- escribir todas las tablas del proyecto, incluidas las que no tenían GRANT
-- explícito (hero, configuración, site_media, etc.).
-- Ejecutar una vez en el SQL Editor de Supabase. Es idempotente.

grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant all on all routines in schema public to service_role;

alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant all on sequences to service_role;
alter default privileges in schema public
  grant all on routines to service_role;
