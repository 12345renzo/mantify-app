# Rendimiento: leer antes de escribir código

Toda pantalla y toda acción de Mantify debe responder en **1 s, máximo 1,5 s**.
Esto vale para código nuevo **y** para cualquier código existente que se toque: si lo que tocas
no cumple, **refactorízalo en el mismo cambio**.

**Nunca a costa de requisitos**: no se quita ni se debilita ninguna validación (Zod, reglas de
dominio, permisos, RLS, triggers), ninguna funcionalidad ni ningún mensaje de error para ganar
velocidad. Si una regla de aquí choca con un requisito, gana el requisito y se avisa al usuario.

## De dónde sale la lentitud

Cada viaje a Supabase cuesta **≈ 0,37 s** con la conexión abierta (medido desde la máquina de
desarrollo en Perú; una conexión nueva, 0,7–1,9 s). El tiempo total ≈ **viajes en serie × 0,37 s**.
Los viajes en paralelo cuentan como uno.

| Presupuesto (viajes en serie) | Máximo |
|---|---|
| Página (incluye `mi_acceso`) | 3 |
| Server action (incluye `mi_acceso` y el `refresh()`/`redirect` que pinta la página) | 4 + los de la página que vuelve a pintar |
| Abrir un modal | 0 (los datos ya están) o 1 |

## Reglas

1. **Paralelo por defecto.** Lo que no depende de otra consulta va en `Promise.all`. Antes de un
   `await` en fila, pregúntate si de verdad necesita el resultado anterior.
   Patrón: `contexto(actor, acción, repos, false, cargar)` en
   `src/modules/intervenciones/application/casos-uso.ts` revisa el permiso primero y después
   carga la empresa y `cargar` a la vez.
2. **Pide solo lo que usas.** Para validar un motivo, una consulta del motivo, no las 9 de
   `opciones()`. Sin URLs firmadas (`obtener(id, false)`) si nadie las muestra.
3. **Nada de `await` en bucle** (`for … await`). Subidas y lecturas múltiples, en `Promise.all`.
4. **La página no espera lo que no muestra.** Lo secundario (botones con formularios, opciones,
   resúmenes) va en su propio `<Suspense>` para que la lista salga primero.
5. **Server actions solo para escribir.** Van **en fila, una a la vez por pestaña**: una lectura
   hecha con action espera a cualquier otra en curso. Para leer: promesa sin `await` desde el
   server component + `use()` en el cliente (ver `layout.tsx` → `cuenta/modal-ficha.tsx`), o un GET.
6. **Modales: datos listos al abrir.** Pásalos desde el servidor o precárgalos al abrir el menú
   (ver `precargarFirma` en `trabajos/modal-firma.tsx`), nunca 3 viajes después del clic.
7. **Valida primero, sube después.** Las fotos se suben cuando ya pasó toda la validación (si no,
   quedan huérfanas), pero en paralelo entre ellas.
8. **Imágenes livianas.** Las fotos pasan por `comprimirImagen` (WebP 1600 px). Un PDF con fotos
   pasa antes por `webpAJpeg` (`src/shared/exportar/imagenes-pdf.ts`).
9. **Mostrar estado mientras carga** («Cargando…», esqueleto), nunca un estado falso
   (p. ej. «Sin firma» mientras aún no se sabe).

## Antes de terminar un cambio

- Cuenta los viajes en serie de lo que tocaste y compáralos con el presupuesto.
- Si es una pantalla o acción importante, mídela con la app compilada
  (`next build && next start -p 3100` + un script Playwright en Firefox) y di los milisegundos.
- Corre `npx tsc --noEmit`, `npx vitest run` y el e2e del módulo: deben seguir pasando igual.
- Si no se llega a 1,5 s sin tocar requisitos, dilo con el número medido y qué lo impide
  (p. ej. la latencia a la región de Supabase), en vez de recortar validaciones.
