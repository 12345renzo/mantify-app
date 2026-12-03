"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import type { EquipoFila } from "@/modules/equipos/application/repositorios";
import {
  ESTADOS_MOVILIZACION,
  ESTADOS_OPERATIVOS,
} from "@/modules/equipos/domain/equipo";
import { COLOR_ESTADO, formatoHorometro } from "@/modules/equipos/ui/formato";
import { campo } from "@/shared/ui/estilos";
import { Paginacion, paginar, ponerEnUrl } from "@/shared/ui/paginacion";
import { PildoraCarga } from "@/shared/ui/carga-filtros";

type Vista = "todos" | "activos" | "inactivos";

// Pestañas, búsqueda y páginas se aplican aquí sobre la flota ya cargada: sin ir al servidor.
export function ListaEquipos({
  filas,
  inicial,
}: {
  filas: EquipoFila[];
  inicial: { vista: Vista; q: string; pagina: string | undefined };
}) {
  const [vista, setVista] = useState<Vista>(inicial.vista);
  const [q, setQ] = useState(inicial.q);
  const [pagina, setPagina] = useState(inicial.pagina);
  // El cuadro de búsqueda responde al instante; la lista se vuelve a pintar en una transición y, mientras
  // tanto, sale «Cargando equipos…» (como los filtros que van al servidor).
  const [busqueda, setBusqueda] = useState(inicial.q);
  const [cargando, iniciar] = useTransition();

  const texto = busqueda.trim().toLowerCase();
  const visibles = filas.filter(
    (e) =>
      (vista === "todos" ||
        (e.estadoMovilizacion === "DESMOVILIZADO") ===
          (vista === "inactivos")) &&
      (!texto ||
        [e.codigo, e.marca, e.modelo].some((c) =>
          c?.toLowerCase().includes(texto),
        )),
  );
  const pag = paginar(visibles, pagina);

  const cambiar = (v: Vista, nuevoQ: string, n: number) => {
    setQ(nuevoQ);
    iniciar(() => {
      setVista(v);
      setBusqueda(nuevoQ);
      setPagina(String(n));
    });
    ponerEnUrl({
      vista: v === "activos" ? null : v,
      q: nuevoQ.trim(),
      pagina: n,
    });
  };

  const pestaña = (v: Vista, etiqueta: string) => (
    <button
      type="button"
      onClick={() => cambiar(v, q, 1)}
      aria-current={vista === v ? "page" : undefined}
      className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
        vista === v ? "bg-primary-soft text-fg" : "text-muted hover:text-fg"
      }`}
    >
      {etiqueta}
    </button>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
        <nav
          aria-label="Vista"
          className="inline-flex rounded-lg border border-border p-1"
        >
          {pestaña("todos", "Todos")}
          {pestaña("activos", "Flota activa")}
          {pestaña("inactivos", "Inactivos")}
        </nav>
        <div className="flex w-full gap-2 sm:w-auto" role="search">
          <label htmlFor="q" className="sr-only">
            Buscar equipo
          </label>
          <input
            id="q"
            type="search"
            maxLength={40}
            value={q}
            onChange={(ev) => cambiar(vista, ev.target.value, 1)}
            placeholder="Código, marca o modelo"
            className={`${campo} sm:w-64`}
          />
        </div>
      </div>

      {cargando && <PildoraCarga texto="Cargando equipos…" />}
      <div aria-busy={cargando} className={cargando ? "opacity-50 transition-opacity" : ""}>
      {visibles.length === 0 ? (
        <p className="px-5 py-12 text-center text-sm text-muted">
          {texto
            ? `Ningún equipo coincide con «${busqueda.trim()}».`
            : vista === "inactivos"
              ? "No hay equipos desmovilizados."
              : "Todavía no hay equipos en la flota."}
        </p>
      ) : (
        <>
          {/* Móvil: una tarjeta por equipo (la tabla de 6 columnas no cabe). */}
          <ul className="divide-y divide-border sm:hidden">
            {pag.items.map((e) => (
              <li key={e.id}>
                <Link
                  href={`/equipos/${e.id}`}
                  className="block px-5 py-4 transition-colors active:bg-surface-2/60"
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-mono font-semibold">{e.codigo}</span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLOR_ESTADO[e.estadoOperativo]}`}
                    >
                      {ESTADOS_OPERATIVOS[e.estadoOperativo]}
                    </span>
                  </span>
                  <span className="mt-1 block truncate text-sm">
                    {e.categoria}
                    {(e.marca || e.modelo) && (
                      <span className="text-muted">
                        {" · "}
                        {[e.marca, e.modelo].filter(Boolean).join(" ")}
                      </span>
                    )}
                  </span>
                  <span className="mt-1 flex items-center justify-between gap-3 text-xs text-muted">
                    <span className="truncate">
                      {e.ubicacion ?? "Sin ubicación"}
                      {e.estadoMovilizacion === "PENDIENTE" &&
                        ` · ${ESTADOS_MOVILIZACION.PENDIENTE}`}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums">
                      {formatoHorometro(e.horometroActual, e.tipoMedidor)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[48rem] text-sm">
              <thead className="bg-surface-2/70 text-left">
                <tr>
                  {[
                    "Código",
                    "Categoría",
                    "Marca / modelo",
                    "Ubicación",
                    "Horómetro",
                    "Estado",
                  ].map((th) => (
                    <th
                      key={th}
                      className={`px-5 py-3 text-[10px] font-semibold tracking-[0.13em] text-muted uppercase ${
                        th === "Horómetro" ? "text-right" : ""
                      }`}
                    >
                      {th}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pag.items.map((e) => (
                  <tr
                    key={e.id}
                    className="transition-colors hover:bg-surface-2/50"
                  >
                    <td className="px-5 py-3">
                      <Link
                        href={`/equipos/${e.id}`}
                        className="font-mono font-semibold hover:text-primary"
                      >
                        {e.codigo}
                      </Link>
                    </td>
                    <td className="px-5 py-3">{e.categoria}</td>
                    <td className="px-5 py-3 text-muted">
                      {[e.marca, e.modelo].filter(Boolean).join(" ") || "—"}
                    </td>
                    <td className="px-5 py-3 text-muted">
                      {e.ubicacion ?? "—"}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-[12px] tabular-nums">
                      {formatoHorometro(e.horometroActual, e.tipoMedidor)}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${COLOR_ESTADO[e.estadoOperativo]}`}
                      >
                        {ESTADOS_OPERATIVOS[e.estadoOperativo]}
                      </span>
                      {e.estadoMovilizacion === "PENDIENTE" && (
                        <span className="ml-2 rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold text-muted">
                          {ESTADOS_MOVILIZACION.PENDIENTE}
                        </span>
                      )}
                    </td>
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
        pagina={pag.pagina}
        paginas={pag.paginas}
        total={pag.total}
        alCambiar={(n) => cambiar(vista, q, n)}
      />
      </div>
    </>
  );
}
