# Plan de despliegue en Cloudflare Workers

Objetivo: que el sitio actual funcione en Cloudflare con el mismo comportamiento
visible (home, fichas, panel, PDFs, vídeos) y con dominio propio.

Estado: **propuesta**, no ejecutada. Revisar antes de empezar.

---

## 0. Diagnóstico del proyecto (verificado)

| Comprobación | Resultado |
| --- | --- |
| `next` | **16.4.3** — OpenNext exige `>=16.4.5` → hay que subir |
| `cacheComponents` | activo (PPR / App Shell) |
| Caché de datos | `"use cache"` + `cacheLife("minutes")` + `cacheTag(...)` |
| Invalidación | `updateTag(...)` y `revalidatePath(...)` en `panel/actions.ts` |
| Rutas | 17 páginas + 17 API routes; sin `middleware`/`proxy` |
| Runtime | todo Node por defecto; ningún `export const runtime` |
| Sistema de archivos | `node:fs` en `hero-panel-store`, `hero-banner-store` (fallbacks) y `site-menu` (código muerto) |
| Imágenes | `next/image` con `remotePatterns` (1 host) y muchas locales |
| Estáticos | 352 archivos, 151 MB, ninguno >25 MB |
| Analytics | Sin scripts de analítica (se retiraron los de Vercel) |
| Build | `node scripts/prepare-next-dev.mjs && next build` (hack de disco externo macOS) |
| Paquete | pnpm 12.8.1, Node 24 local |

Consecuencia directa: los `headers()` de `next.config.ts` para `/fonts`,
`/media` y `/assets` **no se aplican** en Cloudflare, porque los archivos de
`public/` los sirve Static Assets sin pasar por el Worker. Hay que replicarlos en
`public/_headers`.

---

## Estado de ejecución

### Fase 1 — hecha

- `next` subido a **16.4.6**; `eslint-config-next` a la misma versión.
- Instalados `@opennextjs/cloudflare@1.20.19` y `wrangler@4.169.1`.
- Creados `wrangler.jsonc`, `open-next.config.ts`, `public/_headers`, `.dev.vars`.
- `next.config.ts`: `images.unoptimized` + `initOpenNextCloudflareForDev()`.
- `pnpm build`, `typecheck` y `lint`: OK.
- `opennextjs-cloudflare build`: OK.
- `wrangler deploy --dry-run`: **9 244,50 KiB sin comprimir / 1 947,96 KiB gzip**
  → cabe en el plan Free (límite 3 MiB). No hace falta Paid por tamaño.
- `wrangler dev` local: `/`, `/libros`, `/libros/window-seat`,
  `/recursos`, `/api/books`, `/api/resource-asset/1`, `/panel`, `/gracias`,
  `/sitemap.xml`, `/robots.txt` → **200**. Datos de Supabase cargados.
- `public/_headers` verificado en local: `/_next/static/*` y `/media/*` con sus
  `Cache-Control` correctos.

### Avisos detectados

1. `Cache Components are not fully supported on Cloudflare yet` (PR #1318 de
   OpenNext). Es el riesgo ya previsto con `cacheComponents` + PPR. El build
   pasa y las páginas responden, pero hay que verificar invalidación en el
   deploy real.
2. `A DurableObjectNamespace ... no such Durable Object class is exported` en
   `wrangler dev`. El bundle de producción **sí** exporta `DOQueueHandler`
   (verificado en el dry-run). Parece un aviso del modo local; confirmar tras
   el primer deploy.

### Pendiente de cuenta

- ✅ `wrangler login` (cuenta `javpeniaz@gmail.com`, ID `c2d9682179b6c5cb04b1f62cbe7a2f40`).
- ✅ D1 `grayby-next-tag-cache` creada (`5673ce29-9488-4d70-a7da-8979ea6f6417`)
  y tabla `revalidations` creada en remoto.
- ✅ R2 habilitado y bucket `grayby-next-cache` creado.
- ✅ Subdominio `workers.dev`: `grayby`.

---

### Fase 2 — resuelta (Cache Components desactivado)

Deploy: **https://grayby.grayby.workers.dev** (versión `cb1be884`).

Primer intento con `cacheComponents: true` → **500 en todas las páginas**. Es el
bug conocido
([next.js#94880](https://github.com/vercel/next.js/issues/94880),
[opennextjs-cloudflare#1450](https://github.com/opennextjs/opennextjs-cloudflare/issues/1450));
el arreglo (PR [#1318](https://github.com/opennextjs/opennextjs-cloudflare/pull/1318))
sigue sin mergear y no está en la 1.20.19.

Probado sin éxito: `compatibility_date: 2024-09-23`, deploy directo con
`OPEN_NEXT_DEPLOY=true` (esto último sí hace falta para saltar el fallo de
pre-poblado de R2).

Solución aplicada:

- `cacheComponents` y `partialPrefetching` fuera de `next.config.ts`.
- `use cache` / `cacheLife` / `cacheTag` fuera de `src/lib/home-data.ts`.
- `updateTag` fuera de `panel/actions.ts` (queda `revalidatePath`).
- `export const instant = false` eliminado de 6 páginas.
- `revalidate = 60` en home, ficha de libro y recursos.

Resultado verificado en producción:

- Todas las rutas 200 (home, fichas, recursos, panel, gracias, APIs).
- Home con datos reales de Supabase, 33 imágenes, 0 rotas.
- Botón de compra deshabilitado.
- Panel entra y abre secciones; `POST /panel` (server action) responde 200 sin
  excepciones.
- Sin errores de consola.
- `pnpm test:e2e` en local: 12/12.

Trade-off: las páginas de datos se renderizan por petición (home ~0.3–0.5 s en
caliente, ~2.3 s en frío) en vez de PPR estático.

---

## CI/CD — Workers Builds

Estado: **repo listo, conexión pendiente en el dashboard** (requiere OAuth de
GitHub, solo la puede hacer el dueño de la cuenta).

Pasos:

1. Workers & Pages → Worker `grayby` → **Settings** → **Builds** → **Connect**.
2. Autorizar GitHub y elegir `javierpz1996/Gray-project`, rama `main`.
3. Build settings:
   - Build command: `pnpm exec opennextjs-cloudflare build`
   - Deploy command: `OPEN_NEXT_DEPLOY=true pnpm exec wrangler deploy`
   - Preview command: `OPEN_NEXT_DEPLOY=true pnpm exec wrangler versions upload`
   - Root directory: `/`
4. Build variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NODE_VERSION=24`
5. Save and Deploy.

Notas:

- El `name` de `wrangler.jsonc` (`grayby`) debe coincidir con el Worker del
  dashboard o el build falla.
- `OPEN_NEXT_DEPLOY=true` evita el pre-poblado de R2 que falla en local; en CI
  probablemente funcionaría sin él, pero es más determinista.
- Los secretos de runtime (`SUPABASE_SECRET_KEY`, `ADMIN_PASSWORD`) ya están en
  el Worker y no se tocan desde Builds.

---

## Decisiones tomadas

| Tema | Decisión |
| --- | --- |
| Imágenes | `images.unoptimized: true` (0 $). Se sirven los archivos tal cual; sin WebP redimensionado. |
| Plan Workers | Free primero. Se mide el tamaño comprimido y se sube a Paid solo si pasa de 3 MiB o si la CPU aprieta. |
| Despliegue | Manual con `wrangler` (`pnpm deploy`). CI/CD se pospone. |
| Dominio | Pendiente. Se prueba con `*.workers.dev` hasta decidirlo. |
| Cache Components / PPR | **Desactivado** por incompatibilidad con Workers (bug upstream). Se puede reactivar cuando mergeen el PR #1318. |

## Cómo desplegar

```bash
pnpm deploy   # opennextjs-cloudflare build && OPEN_NEXT_DEPLOY=true wrangler deploy
```

`OPEN_NEXT_DEPLOY=true` evita que `wrangler` se auto-delegue a
`opennextjs-cloudflare deploy`, cuyo pre-poblado de R2 falla desde esta red.
La caché de R2 se llena en runtime.

Tras cambiar secretos: `pnpm exec wrangler secret put <NOMBRE>`.


Consecuencias:

- No se configura el binding `IMAGES` ni se toca `next.config` más allá de
  `unoptimized`.
- En `wrangler.jsonc` no hace falta la sección `images`.
- El coste esperado baja a **0 $** si el bundle cabe en Free.
- `_headers` sigue siendo necesario porque `headers()` no aplica a `public/`.

---

## Fase 1 — Esqueleto del adaptador (≈1–2 h)

1. Subir Next a `16.4.6` y comprobar `pnpm build`, `pnpm lint`, `pnpm typecheck`.
2. `pnpm add @opennextjs/cloudflare` y `pnpm add -D wrangler`.
3. Crear `wrangler.jsonc`:
   - `main: ".open-next/worker.js"`
   - `compatibility_date`: la de hoy (≥ `2024-09-23`)
   - `compatibility_flags: ["nodejs_compat", "global_fetch_strictly_public"]`
   - `assets: { directory: ".open-next/assets", binding: "ASSETS" }`
   - `services: [{ binding: "WORKER_SELF_REFERENCE", service: "<nombre>" }]`
   - `r2_buckets`: `NEXT_INC_CACHE_R2_BUCKET`
   - `durable_objects`: `NEXT_CACHE_DO_QUEUE` → `DOQueueHandler` + migración
     `new_sqlite_classes`
   - `d1_databases`: `NEXT_TAG_CACHE_D1`
4. Crear `open-next.config.ts`:
   - `incrementalCache: withRegionalCache(r2IncrementalCache, { mode: "long-lived" })`
   - `queue: doQueue`
   - `tagCache: d1NextTagCache`
   - `enableCacheInterception: false` (obligatorio con PPR)
5. Scripts nuevos en `package.json`: `preview`, `deploy`, `upload`, `cf-typegen`.
   Mantener `build` como está (el script de macOS no molesta en Linux: solo actúa
   si la ruta empieza por `/Volumes/`).
6. `next.config.ts`: añadir `initOpenNextCloudflareForDev()` al final.
7. `.dev.vars` con `NEXTJS_ENV=development`.
8. `public/_headers` replicando los `headers()` actuales + `/_next/static/*`.
9. `.gitignore`: `.open-next/`, `.wrangler/`.
10. Provisionar recursos: bucket R2, base D1 y tabla `revalidations` según la doc
    del adaptador.

## Fase 2 — Deploy de prueba (≈1 h)

1. `pnpm preview` → prueba en el runtime real (`workerd`), no en Node.
2. `pnpm deploy` → URL `*.workers.dev`.
3. Checklist mínimo:
   - `/` (home con datos de Supabase)
   - `/libros` y `?product=slug` (y redirección desde `/details-product`)
   - `/panel` (login con `ADMIN_PASSWORD` y guardado de un libro)
   - `/recursos`, PDFs, vídeos con `Range`
   - `/gracias?libro=...`
   - `/api/books`, `/api/book-media/<id>`, `/api/resource-asset/<id>`

**Este es el punto de decisión.** Si PPR o `updateTag` no se comportan, se
aborda en la fase 3; no antes.

## Fase 3 — Arreglos de código (≈2–4 h, según lo que salga)

| Punto | Acción |
| --- | --- |
| `hero-panel-store`, `hero-banner-store` | Sustituir el fallback `readFile(process.cwd()/public/...)` por import del asset o URL pública |
| `site-menu.ts` | Borrar: no lo importa nadie |
| `@vercel/analytics` | Retirado del proyecto |
| `next/image` | Elegir: binding `IMAGES` (Cloudflare Images, de pago) o `unoptimized` / loader custom |
| `updateTag` | Verificar que invalida en Cloudflare; si no, usar `revalidateTag`/`revalidatePath` |
| `partialPrefetching` | Verificar que no rompe; es opción experimental |
| Server Actions 34 MB | Bajar el límite; 10 MB por archivo ya está capado en el panel. Si hay 1102 (OOM), subir directo a Supabase con signed URL |

## Fase 4 — Secretos y entorno

- `wrangler secret put SUPABASE_SECRET_KEY`
- `wrangler secret put ADMIN_PASSWORD`
- `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` en el
  entorno de build (se inlinean en el bundle).
- Si se usa purga de caché: `CACHE_PURGE_API_TOKEN` y `CACHE_PURGE_ZONE_ID`
  (solo con dominio propio / zona).

## Fase 5 — Dominio

1. Añadir el dominio a Cloudflare y cambiar nameservers si está fuera.
2. Workers → Custom Domain sobre el Worker.
3. SSL automático.
4. (Opcional) Cloudflare Web Analytics si se quiere medir tráfico.

## Fase 6 — CI/CD (opcional)

- Workers Builds conectado al repo de GitHub.
  - Build: `pnpm exec opennextjs-cloudflare build`
  - Deploy: `pnpm exec wrangler deploy`
- Preview por rama.

## Fase 7 — Verificación final

- Paridad visual: home, ficha, footer, menú.
- Panel: guardar libro y ver el cambio reflejado al instante.
- Imágenes: `/_next/image` responde 200 y sirve WebP.
- Rendimiento: TTFB y LCP en móvil.
- Rollback: conservar el deployment anterior de Workers y el commit previo.

---

## Riesgos

| Riesgo | Probabilidad | Impacto | Mitigación |
| --- | --- | --- | --- |
| `updateTag` no soportado por el tag cache | Media | Alto (el panel no refresca) | Probar en fase 2; fallback a `revalidateTag` |
| Worker > 3 MiB comprimido | Alta | Requiere plan Paid | Medir en `wrangler deploy`; Paid son 5 $/mes |
| PPR + `cacheComponents` con comportamientos raros | Media | Medio | Deploy de prueba temprano |
| `node:fs` en rutas alcanzables | Alta | Medio | Fase 3 |
| SDK de Supabase con APIs no soportadas | Baja | Alto | Probar login/panel en fase 2 |
| Subidas de 8–10 MB por Server Action | Media | Medio | Bajar límite o signed URL |
| Fuentes `next/font/google` en build de CI | Baja | Bajo | Cachear o self-host si falla |

## Coste esperado

- Workers: **0 $** si el bundle comprimido cabe en 3 MiB; **5 $/mes** si no.
- R2: céntimos o 0.
- D1: plan free.
- Imágenes: 0 $ (sin optimizar).
- Dominio: ya lo tienes.

## Estimación

4–8 horas de trabajo efectivo, en dos sesiones: esqueleto + deploy de prueba, y
luego arreglos + dominio.

---

## Decisiones pendientes

1. Dominio: se resolverá al final con `workers.dev` como banco de pruebas.



---

## Medios en Cloudinary (sin pasar por el Worker)

Las imágenes, vídeos y archivos subidos desde el panel ya no se sirven por
`/api/...`: se suben a la cuenta de Cloudinary del proyecto y la base guarda la
URL pública directa (`https://res.cloudinary.com/<cloud>/...`). El navegador
los pide directo a Cloudinary, sin gastar CPU del Worker ni tráfico de Supabase.

- Variables de servidor: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`,
  `CLOUDINARY_API_SECRET` (secretos del Worker; también en `.env.local` para
  desarrollo local).
- Las imágenes raster se suben y sirven con `f_auto,q_auto` (formato y calidad
  automáticos).
- Las rutas `/api/...` de medios antiguos solo redirigen a Cloudinary (o sirven
  el binario viejo si todavía no se migró esa fila).
- El binding `MEDIA_BUCKET` de R2 se conserva solo para poder borrar objetos del
  intento anterior; las subidas nuevas no lo usan.

### Puesta en marcha (una sola vez)

1. Ejecutar `supabase/media_storage.sql` en el SQL Editor de Supabase (agrega
   `media_url` a `home_hero`, `site_media`, `hero_panels` y `hero_banners`).
2. Migrar los binarios existentes a Cloudinary:

   ```bash
   pnpm migrate:media --dry-run   # ver qué se subiría
   pnpm migrate:media             # subir y actualizar Supabase
   ```

3. `pnpm deploy`.

El script es idempotente: las filas que ya tienen URL en Cloudinary se omiten.
