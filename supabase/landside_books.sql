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
  (0, 'window-seat', 'Window Seat', '/media/diseno2/imagenes-diseno3/1.webp', 'LS 201', '', 0, null::integer, false),
  (1, 'carry-on', 'Carry-On', '/media/diseno2/imagenes-diseno3/3.webp', 'LS 203', '', 0, null, false),
  (2, 'red-eye', 'Red-Eye', '/media/diseno2/imagenes-diseno3/2.webp', 'LS 207', '', 0, null, true),
  (3, 'duty-free', 'Duty Free', '/media/diseno2/imagenes-diseno3/4.webp', 'LS 211', '', 0, null, true),
  (4, 'layover', 'Layover', '/media/diseno2/imagenes-diseno3/5.webp', 'LS 214', '', 0, null, true),
  (5, 'arrivals-hall', 'Arrivals Hall', '/media/diseno2/imagenes-diseno3/6.webp', 'LS 218', '', 0, null, true),
  (6, 'final-call', 'Final Call', '/media/diseno2/imagenes-diseno3/7.webp', 'LS 222', '', 0, null, false),
  (7, 'lost-luggage', 'Lost Luggage', '/media/diseno2/imagenes-diseno3/1.webp', 'LS 226', '', 0, null, false),
  (8, 'home-time', 'Home Time', '/media/diseno2/imagenes-diseno3/2.webp', 'LS 230', '', 0, null, true)
) as v(position, slug, title, image_url, code, note, price, discount, vertical)
where not exists (select 1 from public.landside_books);
