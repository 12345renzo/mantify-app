"use client";

import {
  createColumnHelper,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ReactTable,
  type RowData,
} from "@tanstack/react-table";
import { useId, useMemo, type ReactNode } from "react";
import { POR_PAGINA_TABLA, paginasDe } from "@/shared/kernel/pagina";
import { PildoraCarga } from "../carga-filtros";
import { campo } from "../estilos";
import { Paginacion } from "../paginacion";

// Lo que usan todas las tablas: orden controlado por la consulta (la base ordena: `manualSorting`).
// Filtros y páginas son de la consulta de cada módulo, no de la tabla.
export const funcionesTabla = tableFeatures({ rowSortingFeature });
export type FuncionesTabla = typeof funcionesTabla;
export const columnasDe = <T extends RowData>() =>
  createColumnHelper<FuncionesTabla, T>();

// La tabla de una página ya servida: el orden es el de la consulta y cambiarlo pide otra página.
// Las columnas van a nivel de módulo (estables); sin quitar el orden (siempre hay uno).
export function useTablaManual<T extends { id: string }, O extends string>({
  columnas,
  filas,
  orden,
  dir,
  alOrdenar,
}: {
  columnas: ColumnDef<FuncionesTabla, T>[];
  filas: T[];
  // null: el orden natural de la consulta (ninguna columna marcada).
  orden: O | null;
  dir: "asc" | "desc";
  alOrdenar: (orden: O, dir: "asc" | "desc") => void;
}) {
  const sorting = useMemo(
    () => (orden ? [{ id: orden, desc: dir === "desc" }] : []),
    [orden, dir],
  );
  return useTable({
    features: funcionesTabla,
    columns: columnas,
    data: filas,
    getRowId: (f) => f.id,
    manualSorting: true,
    enableSortingRemoval: false,
    state: { sorting },
    onSortingChange: (cambio) => {
      const s = (typeof cambio === "function" ? cambio(sorting) : cambio)[0];
      if (s) alOrdenar(s.id as O, s.desc ? "desc" : "asc");
    },
  });
}

// Tabla de datos de toda la app (TanStack Table en modo manual: la base ya filtró, ordenó y paginó).
// PC: tabla con encabezados que ordenan. Celular: una tarjeta por fila. Mientras llega otra página, la
// actual se atenúa y sale la píldora de carga (el mismo diseño que CargaFiltros).
export function TablaDatos<T extends RowData>({
  tabla,
  tarjeta,
  vacio,
  cargando,
  textoCarga,
  pagina,
  total,
  alCambiarPagina,
  anchoMinimo,
  aLaDerecha = [],
}: {
  tabla: ReactTable<FuncionesTabla, T>;
  tarjeta: (fila: T) => ReactNode;
  vacio: ReactNode;
  cargando: boolean;
  textoCarga: string;
  pagina: number;
  total: number;
  alCambiarPagina: (pagina: number) => void;
  // Clase min-w-[…] de la tabla: por debajo, se desplaza dentro de su tarjeta.
  anchoMinimo: string;
  // id de las columnas numéricas (encabezado y celdas alineados a la derecha).
  aLaDerecha?: string[];
}) {
  const filas = tabla.getRowModel().rows;
  const ordenables = tabla.getAllLeafColumns().filter((c) => c.getCanSort());
  const actual = tabla.state.sorting[0];
  const nombre = (h: unknown, id: string) => (typeof h === "string" ? h : id);
  // Puede haber dos tablas en la página (Personal) o la ruta anterior conservada oculta.
  const idOrden = useId();
  return (
    <>
      {cargando && <PildoraCarga texto={textoCarga} />}
      {/* Celular: sin encabezados, el orden se elige aquí. */}
      {ordenables.length > 0 && filas.length > 1 && (
        <div className="border-b border-border px-5 py-3 sm:hidden">
          <label htmlFor={idOrden} className="sr-only">
            Ordenar por
          </label>
          <select
            id={idOrden}
            key={actual ? `${actual.id}:${actual.desc}` : ""}
            defaultValue={actual ? `${actual.id}:${actual.desc ? "desc" : "asc"}` : ""}
            onChange={(ev) => {
              const [id, dir] = ev.target.value.split(":");
              tabla.setSorting([{ id, desc: dir === "desc" }]);
            }}
            className={`${campo} min-h-11`}
          >
            {!actual && <option value="">Ordenar: predeterminado</option>}
            {ordenables.flatMap((c) => {
              const n = nombre(c.columnDef.header, c.id);
              return [
                <option key={`${c.id}:asc`} value={`${c.id}:asc`}>
                  Ordenar: {n} ↑
                </option>,
                <option key={`${c.id}:desc`} value={`${c.id}:desc`}>
                  Ordenar: {n} ↓
                </option>,
              ];
            })}
          </select>
        </div>
      )}
      <div
        data-resultados
        aria-busy={cargando}
        className={cargando ? "opacity-50 transition-opacity" : ""}
      >
        {filas.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-muted">{vacio}</p>
        ) : (
          <>
            <ul className="divide-y divide-border sm:hidden">
              {filas.map((f) => (
                <li key={f.id}>{tarjeta(f.original)}</li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto sm:block">
              <table className={`w-full text-sm ${anchoMinimo}`}>
                <thead className="bg-surface-2/70 text-left">
                  {tabla.getHeaderGroups().map((g) => (
                    <tr key={g.id}>
                      {g.headers.map((h) => {
                        const orden = h.column.getIsSorted();
                        const alinear = aLaDerecha.includes(h.column.id) ? "text-right" : "";
                        const titulo = <tabla.FlexRender header={h} />;
                        return (
                          <th
                            key={h.id}
                            aria-sort={
                              orden === "asc"
                                ? "ascending"
                                : orden === "desc"
                                  ? "descending"
                                  : undefined
                            }
                            className={`px-4 py-3 text-[10px] font-semibold tracking-[0.13em] whitespace-nowrap text-muted uppercase ${alinear}`}
                          >
                            {h.column.getCanSort() ? (
                              <button
                                type="button"
                                onClick={h.column.getToggleSortingHandler()}
                                className={`inline-flex items-center gap-1 uppercase hover:text-fg ${orden ? "text-fg" : ""}`}
                              >
                                {titulo}
                                <span aria-hidden className="w-2.5">
                                  {orden === "asc" ? "↑" : orden === "desc" ? "↓" : "↕"}
                                </span>
                              </button>
                            ) : (
                              titulo
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-border">
                  {filas.map((f) => (
                    <tr key={f.id} className="transition-colors hover:bg-surface-2/50">
                      {f.getAllCells().map((c) => (
                        <td
                          key={c.id}
                          className={`px-4 py-3 ${aLaDerecha.includes(c.column.id) ? "text-right" : ""}`}
                        >
                          <tabla.FlexRender cell={c} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <Paginacion
          param="pagina"
          params={{}}
          pagina={pagina}
          paginas={paginasDe(total)}
          total={total}
          porPagina={POR_PAGINA_TABLA}
          alCambiar={alCambiarPagina}
        />
      </div>
    </>
  );
}
