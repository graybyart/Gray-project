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
