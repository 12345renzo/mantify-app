"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState, useTransition } from "react";
import {
  ESTADOS_MOVILIZACION,
  ESTADOS_OPERATIVOS,
  esActivo,
} from "@/modules/equipos/domain/equipo";
import type { EquipoFila } from "@/modules/equipos/application/repositorios";
import { equiposCache } from "@/modules/equipos/ui/equipos-cache";
import { COLOR_ESTADO, formatoHorometro } from "@/modules/equipos/ui/formato";
import { campo } from "@/shared/ui/estilos";
import { Paginacion, paginar, ponerEnUrl } from "@/shared/ui/paginacion";
import { PildoraCarga } from "@/shared/ui/carga-filtros";

type Vista = "todos" | "activos" | "inactivos";

const pildora = "inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap";
const gris = "bg-surface-2 text-muted";

// Los tres estados del equipo: operativo (¿funciona?), movilización (¿está en la flota?) y el final.
function Operativo({ e }: { e: EquipoFila }) {
  return (
    <span className={`${pildora} ${COLOR_ESTADO[e.estadoOperativo]}`}>
      {ESTADOS_OPERATIVOS[e.estadoOperativo]}
    </span>
  );
}
function Movilizacion({ e }: { e: EquipoFila }) {
  return (
    <span className={`${pildora} ${gris}`}>
      {ESTADOS_MOVILIZACION[e.estadoMovilizacion]}
    </span>
  );
}
function Final({ e }: { e: EquipoFila }) {
  return esActivo(e) ? (
    <span className={`${pildora} bg-ok-soft text-ok`}>Activo</span>
  ) : (
    <span className={`${pildora} bg-bad-soft text-bad`}>Inactivo</span>
  );
}

// Pestañas, búsqueda y páginas se aplican aquí sobre la flota ya cargada: sin ir al servidor.
// La flota sale de la caché de React Query (la hidrata la página; al guardar se vuelve a pedir sola).
export function ListaEquipos({
  inicial,
}: {
  inicial: { vista: Vista; q: string; pagina: string | undefined };
}) {
  const { data: filas } = useSuspenseQuery(equiposCache.lista());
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
      (vista === "todos" || esActivo(e) === (vista === "activos")) &&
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
      className={`min-h-11 rounded-md px-3 py-1.5 text-sm leading-tight font-medium transition-colors sm:min-h-0 ${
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
          className="grid w-full grid-cols-3 rounded-lg border border-border p-1 sm:inline-flex sm:w-auto"
        >
          {pestaña("todos", "Todas las flotas")}
          {pestaña("activos", "Flota activa")}
          {pestaña("inactivos", "Flota inactiva")}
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
                    <Final e={e} />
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
                    </span>
                    <span className="shrink-0 font-mono tabular-nums">
                      {formatoHorometro(e.horometroActual, e.tipoMedidor)}
                    </span>
                  </span>
                  <span className="mt-2 flex flex-wrap gap-1.5">
                    <Operativo e={e} />
                    <Movilizacion e={e} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full min-w-[56rem] text-sm">
              <thead className="bg-surface-2/70 text-left">
                <tr>
                  {[
                    "Código",
                    "Categoría",
                    "Marca / modelo",
                    "Ubicación",
                    "Horómetro",
                    "Estado operativo",
                    "Movilización",
                    "Estado final",
                  ].map((th) => (
                    <th
                      key={th}
                      className={`px-4 py-3 text-[10px] font-semibold tracking-[0.13em] whitespace-nowrap text-muted uppercase ${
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
                    <td className="px-4 py-3">
                      <Link
                        href={`/equipos/${e.id}`}
                        className="font-mono font-semibold whitespace-nowrap hover:text-primary"
                      >
                        {e.codigo}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{e.categoria}</td>
                    <td className="px-4 py-3 text-muted">
                      {[e.marca, e.modelo].filter(Boolean).join(" ") || "—"}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {e.ubicacion ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[12px] tabular-nums">
                      {formatoHorometro(e.horometroActual, e.tipoMedidor)}
                    </td>
                    <td className="px-4 py-3">
                      <Operativo e={e} />
                    </td>
                    <td className="px-4 py-3">
                      <Movilizacion e={e} />
                    </td>
                    <td className="px-4 py-3">
                      <Final e={e} />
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
