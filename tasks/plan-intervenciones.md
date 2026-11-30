# Plan: Registro de intervenciones (renombre de Paradas + F-40)

Spec: `SPEC-intervenciones.md`. Tareas: `tasks/todo-intervenciones.md`.
Regla de oro: **una fase no empieza si la anterior no pasa sus verificaciones** (base, unitarias, typecheck, lint, build y, donde se indica, Firefox). Todo el SQL va por `execute_sql` y queda guardado en `tests/integration/`. Los `delete` los corre el usuario en el SQL editor.

## Orden y dependencias

```
F0 Renombre ─► F1 Catálogos ─► F2 Permisos/visibilidad ─► F3 F-40 + V°B° ─► F4 PDF imágenes ─► F5 OT + Engrase ─► F6 Reportes/importación/WhatsApp
```

* **F0 primero**: todo lo nuevo usa los nombres nuevos; es lo único que se prueba contra lo que ya existía.
* **F1** es independiente pero sin catálogos no se puede ver nada en pantalla.
* **F2 antes de F3**: los formularios nuevos nacen ya con la visibilidad correcta.
* **F4 aislada**: es lo más arriesgado (`pdf.ts` a mano); no bloquea F3.
* F5 y F6 dependen de F3 (usan las tablas y funciones nuevas).

## Riesgos

| Riesgo                                                                                   | Mitigación                                                                  |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Recrear ~10 funciones SQL con el nombre nuevo y que una quede apuntando a `paradas`      | Antes y después: consulta que busca `parada` en `prosrc` (solo debe quedar `motivos_parada`); correr todos los `tests/integration/*.sql` |
| Duplicado/cruce no se ve con RLS por rol                                                  | La revisión corre dentro de la función `security definer`, no en el cliente  |
| Incrustar PNG con transparencia y JPEG en `pdf.ts`                                        | Tarea propia con pruebas de contenido; los PDF viejos no deben cambiar       |
| `descripcion` vs `hallazgo` vs síntoma vs pendientes                                      | Tarea 0.1 fija el mapeo por escrito antes de tocar la base                  |
| 55 archivos con el nombre viejo                                                           | `grep -ri parada` debe quedar solo en `motivos_parada` y cortes históricos   |

## Puntos de control con el usuario (prueba en Firefox)

* **A** — tras F0 y F1: la pantalla `/intervenciones` abre vacía, con el menú nuevo y los catálogos cargados.
* **B** — tras F3: crear una intervención con un técnico, validarla con un supervisor, ver que otro técnico no la ve.
* **C** — tras F4: el PDF F-40 con las firmas.
* **D** — al final: OT, Engrase, importación, WhatsApp.
