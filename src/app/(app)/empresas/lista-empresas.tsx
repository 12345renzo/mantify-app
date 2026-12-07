"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo } from "react";
import type { EmpresaResumen, Plan } from "@/modules/plataforma/application/consultas";
import {
  CLAVES_CONSULTA_EMPRESAS,
  consultaEmpresasAParams,
  leerConsultaEmpresas,
  type ConsultaEmpresas,
} from "@/modules/plataforma/application/esquemas";
import { ESTADOS_MEMBRESIA } from "@/modules/plataforma/domain/estado-membresia";
import { empresasCache } from "@/modules/plataforma/ui/empresas-cache";
import { ESTADO_UI, EstadoPill } from "@/modules/plataforma/ui/estado-pill";
import type { FechaISO } from "@/shared/kernel/fechas";
import { tarjeta } from "@/shared/ui/estilos";
import { formatoFecha } from "@/shared/ui/formato";
import { IconoEmpresa } from "@/shared/ui/iconos";
import { Buscador, Selector } from "@/shared/ui/tabla/filtros-tabla";
import { columnasDe, TablaDatos, useTablaManual } from "@/shared/ui/tabla/tabla-datos";
import { useConsultaUrl } from "@/shared/ui/tabla/use-consulta-url";
import { AccionesFila } from "./acciones-fila";

const col = columnasDe<EmpresaResumen>();
const SIN_FILAS: EmpresaResumen[] = [];
const leer = (p: Record<string, string>) => leerConsultaEmpresas(p);

function Nombre({ e }: { e: EmpresaResumen }) {
  return (
    <div className="min-w-0">
      <Link href={`/empresas/${e.id}`} className="font-medium tracking-tight hover:text-primary">
        {e.nombre}
      </Link>
      <p className="mt-0.5 font-mono text-[10.5px] text-muted">RUC {e.ruc}</p>
    </div>
  );
}

function columnas(planes: Plan[], hoy: FechaISO) {
  const nombrePlan = new Map(planes.map((p) => [p.id, p.nombre]));
  return col.columns([
    col.accessor("nombre", { header: "Empresa", cell: ({ row }) => <Nombre e={row.original} /> }),
    col.display({
      id: "plan",
      header: "Plan",
      cell: ({ row }) => (
        <span className="rounded-md border border-border bg-surface-2/60 px-2 py-0.5 text-xs font-medium">
          {nombrePlan.get(row.original.planId) ?? "—"}
        </span>
      ),
    }),
    col.accessor("estado", { header: "Estado", cell: ({ getValue }) => <EstadoPill estado={getValue()} /> }),
    col.accessor("fechaFin", {
      id: "vence",
      header: "Vence",
      cell: ({ getValue }) => (
        <span className="text-muted tabular-nums">{formatoFecha(getValue())}</span>
      ),
    }),
    col.display({
      id: "gracia",
      header: "Gracia",
      cell: ({ row }) => <span className="text-muted tabular-nums">{row.original.diasGracia} d</span>,
    }),
    col.display({
      id: "acciones",
      header: "Acciones",
      cell: ({ row }) => <AccionesFila empresa={row.original} planes={planes} hoy={hoy} />,
    }),
  ]);
}

// Cartera de empresas: llega hidratada; buscar, filtrar, ordenar o paginar pide solo esa página. Guardar
// (renovar, editar, dar de baja) la vuelve a pedir sola.
export function ListaEmpresas({ inicial, hoy }: { inicial: ConsultaEmpresas; hoy: FechaISO }) {
  const { consulta, cambiar, cambiarLuego } = useConsultaUrl(
    inicial,
    consultaEmpresasAParams,
    leer,
    CLAVES_CONSULTA_EMPRESAS,
  );
  const r = useQuery(empresasCache.lista(consulta));
  if (r.isError && !r.data) throw r.error;
  const planes = r.data?.planes;
  const cols = useMemo(() => columnas(planes ?? [], hoy), [planes, hoy]);
  const tabla = useTablaManual({
    columnas: cols,
    filas: r.data?.filas ?? SIN_FILAS,
    orden: consulta.orden,
    dir: consulta.dir,
    alOrdenar: (orden, dir) => cambiar({ orden: orden as ConsultaEmpresas["orden"], dir }),
  });
  const filtrado = Boolean(consulta.q || consulta.estado || consulta.plan);
  const total = r.data?.total ?? 0;

  if (!filtrado && total === 0 && !r.isPlaceholderData) {
    return (
      <div className={`${tarjeta} px-5 py-16 text-center`}>
        <span className="mx-auto grid size-12 place-items-center rounded-xl bg-primary-soft text-primary">
          <IconoEmpresa />
        </span>
        <p className="mt-4 font-semibold">Todavía no hay empresas</p>
        <p className="mt-1 text-sm text-muted">Crea la primera para empezar a registrar pagos.</p>
      </div>
    );
  }

  return (
    <div className={`${tarjeta} overflow-hidden`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4 sm:px-6">
        <div>
          <h2 className="text-base font-semibold tracking-[-0.02em]">Cartera de empresas</h2>
          <p className="mt-0.5 text-sm text-muted">
            {total} {total === 1 ? "empresa" : "empresas"}
            {filtrado ? " con ese filtro" : total === 1 ? " registrada" : " registradas"}
          </p>
        </div>
        <span className="font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
          RUC · Plan · Membresía
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3.5 sm:px-6">
        <Buscador
          etiqueta="Buscar por nombre o RUC"
          inicial={consulta.q}
          alEscribir={(q) => cambiarLuego({ q })}
        />
        <div className="flex w-full flex-wrap gap-3 sm:ml-auto sm:w-auto">
          <Selector
            etiqueta="Estado"
            todos="Todo estado"
            inicial={consulta.estado ?? ""}
            opciones={ESTADOS_MEMBRESIA.map((e) => ({ valor: e, texto: ESTADO_UI[e].etiqueta }))}
            alElegir={(v) => cambiar({ estado: (v || undefined) as ConsultaEmpresas["estado"] })}
          />
          <Selector
            etiqueta="Plan"
            todos="Todo plan"
            inicial={consulta.plan ?? ""}
            opciones={(planes ?? []).map((p) => ({ valor: p.id, texto: p.nombre }))}
            alElegir={(v) => cambiar({ plan: v || undefined })}
          />
        </div>
      </div>
      <TablaDatos
        tabla={tabla}
        tarjeta={(e) => (
          <div className="flex flex-col gap-2.5 px-5 py-4">
            <div className="flex items-start justify-between gap-3">
              <Nombre e={e} />
              <EstadoPill estado={e.estado} />
            </div>
            <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted tabular-nums">
              <span>Plan {planes?.find((p) => p.id === e.planId)?.nombre ?? "—"}</span>
              <span>Vence {formatoFecha(e.fechaFin)}</span>
              <span>Gracia {e.diasGracia} d</span>
            </p>
            <AccionesFila empresa={e} planes={planes ?? []} hoy={hoy} />
          </div>
        )}
        vacio="Ninguna empresa coincide con la búsqueda o el filtro."
        cargando={r.isPlaceholderData}
        textoCarga="Cargando empresas…"
        pagina={r.data?.pagina ?? consulta.pagina}
        total={total}
        alCambiarPagina={(pagina) => cambiar({ pagina })}
        anchoMinimo="min-w-[52rem]"
        aLaDerecha={["gracia", "acciones"]}
      />
    </div>
  );
}
