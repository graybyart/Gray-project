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
