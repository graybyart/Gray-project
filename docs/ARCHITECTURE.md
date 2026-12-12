# Arquitectura actual — GRAYBY

Este documento fija qué es el sitio actual y qué se conserva como referencia.
La regla principal es **no cambiar el diseño que ya está en producción**.

## Sitio público actual (Diseño 3)

| Ruta | Qué es |
| --- | --- |
| `/` | Home con el clon de Diseño 3, hero, novedades, vídeos, libros, footer. |
| `/details-product` | Entrada al catálogo de libros. |
| `/details-product/[slug]` | Ficha de libro: carrusel, temas, capítulos y oferta. |
| `/gracias` | Pantalla posterior al pago (`?libro=slug`). Sin cobro activo todavía. |
| `404` (`not-found`) | Página de error con el footer del home y sin navbar. |

Diseño de referencia: **Diseño 3** (`windbreaker.css`, `diseno-3-footer`,
`details-product-d3`). Las páginas nuevas deben seguir ese lenguaje.

## Datos y compra

- El panel `/panel` es la única entrada de contenido.
- Los libros, novedades, vídeos, promos y hero viven en Supabase.
- La home lee esos datos en el servidor con `use cache` y tags
  (`home:news`, `home:videos`, `home:books`, `home:hero`, `home:promos`).
  Las actions del panel llaman a `updateTag` + `revalidatePath` para que la
  home refleje el cambio al instante.
- La ficha lee Supabase. El botón “Comprar” está deshabilitado: todavía no hay
  pasarela de pago conectada.
- Los precios que se muestran en la base son informativos.

## Conservado como referencia / legado

Estas rutas se mantienen para no romper enlaces ni material de diseño, pero no
son el sitio canónico:

- `(site)/documentos`, `(site)/portafolio/[slug]`: páginas del sitio anterior.
- `/diseno-3`, `/diseno-3/separadores`, `/diseno-3/footers`: referencias visuales.
- `/desing-system`: documentación interna del design system.
- `components/home/design-2/**`: referencia de diseño; se usa en el showcase y
  en el menú de navegación heredado.

`/desing-system`, `/diseno-3` y el portafolio viejo quedan fuera del sitemap.
No se eliminan para no afectar el diseño ni los enlaces actuales.

## Reglas para cambios

1. No tocar el diseño de Diseño 3 sin pedido explícito.
2. No agregar nuevas pantallas con Diseño 2 ni con el design system Gray.
3. Toda pantalla nueva usa las piezas de Diseño 3 y el footer del home.
4. No borrar rutas o componentes heredados sin revisar enlaces y diseño.
5. Los precios se cargan desde el panel, no desde `libros.ts`.

## Pendiente conocido

- Inglés indexable: hoy el idioma es estado de cliente (`localStorage`). Requiere
  rutas `/en` y render en servidor; no se hace de forma parcial para no duplicar
  contenido ni romper el diseño.
- Pasarela de pago y entrega automática del PDF (sin definir).
- Reemplazo de assets del clon por obra propia.
