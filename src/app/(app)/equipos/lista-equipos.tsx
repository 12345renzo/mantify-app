"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  CLAVES_CONSULTA_EQUIPOS,
  consultaAParams,
  leerConsultaEquipos,
  type ConsultaEquipos,
} from "@/modules/equipos/application/esquemas";
import type { EquipoFila } from "@/modules/equipos/application/repositorios";
import { ESTADOS_OPERATIVOS } from "@/modules/equipos/domain/equipo";
import { equiposCache } from "@/modules/equipos/ui/equipos-cache";
import { campo } from "@/shared/ui/estilos";
import { TablaDatos, useTablaManual } from "@/shared/ui/tabla/tabla-datos";
import { useConsultaUrl } from "@/shared/ui/tabla/use-consulta-url";
import { COLUMNAS_EQUIPOS, TarjetaEquipo } from "./columnas-equipos";

const SIN_FILAS: EquipoFila[] = [];
const VISTAS = [
  ["todos", "Todas las flotas"],
  ["activos", "Flota activa"],
  ["inactivos", "Flota inactiva"],
] as const;

// Pestañas, filtros, búsqueda, orden y páginas los resuelve la base: cada vista pide solo su página.
// La página llega hidratada en la caché de React Query; al guardar se vuelve a pedir sola.
export function ListaEquipos({ inicial }: { inicial: ConsultaEquipos }) {
  const { consulta, cambiar, cambiarLuego } = useConsultaUrl(
    inicial,
    consultaAParams,
    leerConsultaEquipos,
    CLAVES_CONSULTA_EQUIPOS,
  );
  const [texto, setTexto] = useState(inicial.q);
  const r = useQuery(equiposCache.lista(consulta));
  if (r.isError && !r.data) throw r.error;
  const tabla = useTablaManual({
    columnas: COLUMNAS_EQUIPOS,
    filas: r.data?.filas ?? SIN_FILAS,
    orden: consulta.orden,
    dir: consulta.dir,
    alOrdenar: (orden, dir) => cambiar({ orden, dir }),
  });

  const filtrando = Boolean(consulta.q || consulta.estado || consulta.categoria);
  const filtro = `${campo} min-h-11 sm:min-h-0 sm:w-auto`;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
        <nav
          aria-label="Vista"
          className="grid w-full grid-cols-3 rounded-lg border border-border p-1 sm:inline-flex sm:w-auto"
        >
          {VISTAS.map(([v, etiqueta]) => (
            <button
              key={v}
              type="button"
              onClick={() => cambiar({ vista: v })}
              aria-current={consulta.vista === v ? "page" : undefined}
              className={`min-h-11 rounded-md px-3 py-1.5 text-sm leading-tight font-medium transition-colors sm:min-h-0 ${
                consulta.vista === v ? "bg-primary-soft text-fg" : "text-muted hover:text-fg"
              }`}
            >
              {etiqueta}
            </button>
          ))}
        </nav>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto" role="search">
          <label htmlFor="q" className="sr-only">
            Buscar equipo
          </label>
          <input
            id="q"
            type="search"
            maxLength={40}
            value={texto}
            onChange={(ev) => {
              setTexto(ev.target.value);
              cambiarLuego({ q: ev.target.value });
            }}
            placeholder="Código, marca o modelo"
            className={`${campo} col-span-2 sm:w-56`}
          />
          <label htmlFor="f-estado" className="sr-only">
            Estado operativo
          </label>
          <select
            id="f-estado"
            defaultValue={consulta.estado ?? ""}
            onChange={(ev) =>
              cambiar({ estado: (ev.target.value || undefined) as ConsultaEquipos["estado"] })
            }
            className={filtro}
          >
            <option value="">Estado</option>
            {Object.entries(ESTADOS_OPERATIVOS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <label htmlFor="f-categoria" className="sr-only">
            Categoría
          </label>
          <select
            id="f-categoria"
            defaultValue={consulta.categoria ?? ""}
            onChange={(ev) => cambiar({ categoria: ev.target.value || undefined })}
            className={filtro}
          >
            <option value="">Categoría</option>
            {r.data?.categorias.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.nombre}
              </option>
            ))}
          </select>
        </div>
      </div>

      <TablaDatos
        tabla={tabla}
        tarjeta={(e) => <TarjetaEquipo e={e} />}
        vacio={
          filtrando
            ? "Ningún equipo coincide con la búsqueda o los filtros."
            : consulta.vista === "inactivos"
              ? "No hay equipos desmovilizados."
              : "Todavía no hay equipos en la flota."
        }
        cargando={r.isPlaceholderData}
        textoCarga="Cargando equipos…"
        pagina={r.data?.pagina ?? consulta.pagina}
        total={r.data?.total ?? 0}
        alCambiarPagina={(pagina) => cambiar({ pagina })}
        anchoMinimo="min-w-[56rem]"
        aLaDerecha={["horometro"]}
      />
    </>
  );
}
