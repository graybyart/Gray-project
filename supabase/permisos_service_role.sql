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
