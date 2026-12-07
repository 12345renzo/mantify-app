"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import type { ReactNode } from "react";
import type {
  FilaLista,
  ListaIntervenciones as Lista,
} from "@/modules/intervenciones/application/casos-uso";
import {
  CLAVES_CONSULTA_INTERVENCIONES,
  consultaIntervencionesAParams,
  leerConsultaIntervenciones,
  type ConsultaIntervenciones,
} from "@/modules/intervenciones/application/esquemas";
import {
  COLUMNAS_DIARIO,
  filaDiario,
} from "@/modules/intervenciones/application/reportes";
import {
  MODOS_LISTA,
  MOTIVOS_LISTA,
  VISTAS_LISTA,
  vistasDe,
} from "@/modules/intervenciones/domain/listado";
import { intervencionesCache } from "@/modules/intervenciones/ui/intervenciones-cache";
import { sumarDias, type FechaISO } from "@/shared/kernel/fechas";
import { POR_PAGINA_TABLA, paginasDe } from "@/shared/kernel/pagina";
import { PildoraCarga } from "@/shared/ui/carga-filtros";
import { boton, campo2, tarjeta } from "@/shared/ui/estilos";
import { formatoFecha } from "@/shared/ui/formato";
import { Paginacion } from "@/shared/ui/paginacion";
import { Buscador } from "@/shared/ui/tabla/filtros-tabla";
import { PestanasFiltro } from "@/shared/ui/tabla/pestanas-filtro";
import {
  columnasDe,
  TablaDatos,
  useTablaManual,
} from "@/shared/ui/tabla/tabla-datos";
import { useConsultaUrl } from "@/shared/ui/tabla/use-consulta-url";
import { ModalVb } from "./formulario-f40";
import { ModalExcel } from "./modal-excel";

type Registro = Extract<Lista, { vista: "registro" }>;
type Cambiar = (cambio: Partial<ConsultaIntervenciones>) => void;

const leer = (p: Record<string, string>) => leerConsultaIntervenciones(p);
const nf = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });
const th =
  "px-4 py-3 text-[10px] font-semibold tracking-[0.13em] text-muted uppercase";
const td = "px-4 py-2.5";
const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
const nombreMes = (mes: string) =>
  `${MESES[Number(mes.slice(5, 7)) - 1]} ${mes.slice(0, 4)}`;

const VB: Record<string, { texto: string; clase: string }> = {
  PENDIENTE: { texto: "V°B° pendiente", clase: "bg-warn-soft text-warn" },
  APROBADO: { texto: "V°B° aprobado", clase: "bg-ok-soft text-ok" },
  OBSERVADO: { texto: "Observado", clase: "bg-bad-soft text-bad" },
};
const COLOR_MOTIVO = (c: string) =>
  c === "MCI"
    ? "bg-bad-soft text-bad"
    : c === "ENGRASE"
      ? "bg-ok-soft text-ok"
      : "bg-primary-soft text-fg";

// Tabla del día (las mismas columnas que el reporte diario) + V°B°.
const col = columnasDe<FilaLista>();
const COLUMNAS = col.columns([
  ...COLUMNAS_DIARIO.map((c, i) =>
    col.display({
      id: `c${i}`,
      header: c.titulo,
      cell: ({ row }) => {
        const valor = filaDiario(row.original)[i];
        return i === 0 ? (
          <Link
            href={`/intervenciones/${row.original.id}`}
            className="font-mono font-semibold whitespace-nowrap hover:text-primary"
          >
            {valor}
          </Link>
        ) : (
          <span
            className={
              i === 9 ? "block max-w-64 truncate" : "whitespace-nowrap"
            }
          >
            {valor}
          </span>
        );
      },
    }),
  ),
  col.display({
    id: "vb",
    header: "V°B°",
    cell: ({ row }) =>
      row.original.vbEstado ? VB[row.original.vbEstado].texto : "—",
  }),
]);
const SIN_FILAS: FilaLista[] = [];
const sinOrden = () => {};

// Registro de intervenciones: llega hidratado; cambiar de pestaña, día, mes, motivo, búsqueda o página
// pide solo esa lista (GET) y la anterior se sigue viendo, atenuada, mientras llega. Guardar desde un
// modal la vuelve a pedir sola.
export function ListaIntervenciones({
  inicial,
  rol,
  hoy,
}: {
  inicial: ConsultaIntervenciones;
  rol: string | null;
  hoy: FechaISO;
}) {
  const { consulta, cambiar, cambiarLuego } = useConsultaUrl(
    inicial,
    consultaIntervencionesAParams,
    leer,
    CLAVES_CONSULTA_INTERVENCIONES,
  );
  const r = useQuery(intervencionesCache.lista(consulta));
  if (r.isError && !r.data) throw r.error;
  const d = r.data;
  const cargando = r.isPlaceholderData;
  const vistas = vistasDe(rol);

  return (
    <>
      <div className="mb-6">
        <PestanasFiltro
          etiqueta="Vista"
          opciones={vistas.map((v) => [v, VISTAS_LISTA[v]] as const)}
          actual={vistas.includes(consulta.vista) ? consulta.vista : "registro"}
          alElegir={(vista) => cambiar({ vista })}
        />
      </div>
      {cargando && <PildoraCarga texto="Cargando registros…" />}
      <div
        aria-busy={cargando}
        className={cargando ? "opacity-50 transition-opacity" : ""}
      >
        {d?.vista === "registro" && (
          <VistaRegistro
            d={d}
            consulta={consulta}
            cambiar={cambiar}
            buscar={(q) => cambiarLuego({ q })}
            hoy={hoy}
          />
        )}
        {d?.vista === "validar" && <PorValidar filas={d.filas} mias={d.mias} />}
        {d?.vista === "observados" && <Observados filas={d.filas} />}
      </div>
    </>
  );
}

function VistaRegistro({
  d,
  consulta,
  cambiar,
  buscar,
  hoy,
}: {
  d: Registro;
  consulta: ConsultaIntervenciones;
  cambiar: Cambiar;
  buscar: (q: string) => void;
  hoy: FechaISO;
}) {
  const tabla = useTablaManual({
    columnas: COLUMNAS,
    filas: d.filas ?? SIN_FILAS,
    orden: null,
    dir: "asc",
    alOrdenar: sinOrden,
  });
  const { modo, motivo, q } = consulta;
  const chip = (activo: boolean) =>
    `rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${activo ? "border-primary bg-primary-soft text-fg" : "border-border text-muted hover:text-fg"}`;
  const titulo =
    modo === "dia"
      ? `Intervenciones del ${formatoFecha(d.fecha)}`
      : modo === "mes"
        ? `Intervenciones de ${nombreMes(d.mes)}`
        : "Todas las intervenciones (último año)";
  const vacio =
    "No hay intervenciones con esos criterios. Usa Mes o Todas para ver más.";

  return (
    <div className="flex flex-col gap-5">
      <section className={`${tarjeta} flex flex-col gap-4 p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center gap-2">
          <PestanasFiltro
            etiqueta="Período"
            opciones={
              Object.entries(MODOS_LISTA) as [
                ConsultaIntervenciones["modo"],
                string,
              ][]
            }
            actual={modo}
            alElegir={(m) => cambiar({ modo: m })}
          />
          {modo === "dia" && (
            <>
              <button
                type="button"
                onClick={() => cambiar({ fecha: sumarDias(d.fecha, -1) })}
                className={boton.secundario}
                aria-label="Día anterior"
              >
                ◀
              </button>
              <button
                type="button"
                onClick={() => cambiar({ fecha: sumarDias(d.fecha, 1) })}
                disabled={d.fecha >= hoy}
                className={`${boton.secundario} disabled:opacity-50`}
                aria-label="Día siguiente"
              >
                ▶
              </button>
              <input
                key={d.fecha}
                type="date"
                max={hoy}
                defaultValue={d.fecha}
                onChange={(ev) =>
                  ev.target.value && cambiar({ fecha: ev.target.value })
                }
                aria-label="Día"
                className={`${campo2} w-full sm:w-auto`}
              />
            </>
          )}
          {modo === "mes" && (
            <input
              key={d.mes}
              type="month"
              max={hoy.slice(0, 7)}
              defaultValue={d.mes}
              onChange={(ev) =>
                ev.target.value && cambiar({ mes: ev.target.value })
              }
              aria-label="Mes"
              className={`${campo2} w-full sm:w-auto`}
            />
          )}
          <Buscador
            etiqueta="N°, código, sistema, responsable…"
            inicial={q}
            alEscribir={buscar}
          />
          <div className="ml-auto flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                cambiar({ tabla: consulta.tabla ? undefined : "1" })
              }
              className={boton.secundario}
            >
              {consulta.tabla ? "Tarjetas" : "Tabla"}
            </button>
            <a
              href={`/api/intervenciones/diario?fecha=${d.fecha}`}
              className={boton.secundario}
              download
            >
              PDF día
            </a>
            <ModalExcel hoy={hoy} />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5" aria-label="Motivo">
          <button
            type="button"
            onClick={() => cambiar({ motivo: undefined })}
            className={chip(!motivo)}
          >
            Todos
          </button>
          {MOTIVOS_LISTA.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => cambiar({ motivo: c })}
              aria-pressed={motivo === c}
              className={chip(motivo === c)}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5" aria-label="Últimos 7 días">
          {d.tira.map((t) => (
            <button
              key={t.dia}
              type="button"
              onClick={() => cambiar({ modo: "dia", fecha: t.dia })}
              className={`rounded-lg border px-2.5 py-1 text-xs tabular-nums ${modo === "dia" && t.dia === d.fecha ? "border-warn bg-warn-soft font-semibold" : "border-border text-muted hover:text-fg"}`}
            >
              {ddmm(t.dia)} · {t.n}
            </button>
          ))}
        </div>
      </section>

      {d.abiertas.length > 0 && (
        <section
          data-resultados
          className={`${tarjeta} overflow-hidden border-bad/50`}
        >
          <h2 className="border-b border-border px-5 py-3 text-sm font-semibold text-bad sm:px-6">
            Paradas abiertas ({d.abiertas.length})
          </h2>
          <ul className="divide-y divide-border">
            {d.abiertas.map((p) => (
              <li key={p.id}>
                <Tarjeta p={p} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section data-resultados className={`${tarjeta} overflow-hidden`}>
        <h2 className="border-b border-border px-5 py-3 text-sm font-semibold sm:px-6">
          {titulo} · {d.total} · {nf.format(d.horas)} h
          {(motivo || q) && " (filtrado)"}
        </h2>
        {consulta.tabla ? (
          <TablaDatos
            tabla={tabla}
            tarjeta={(p) => <Tarjeta p={p} valida={p.valida} />}
            vacio={vacio}
            // La atenuación y la píldora ya las pone la lista entera.
            cargando={false}
            textoCarga="Cargando registros…"
            pagina={d.pagina}
            total={d.total}
            alCambiarPagina={(pagina) => cambiar({ pagina })}
            anchoMinimo="min-w-[64rem]"
          />
        ) : (
          <>
            {d.filas.length === 0 ? (
              <p className="px-5 py-12 text-center text-sm text-muted">
                {vacio}
              </p>
            ) : (
              <ul className="divide-y divide-border">
                {d.filas.map((p) => (
                  <li key={p.id}>
                    <Tarjeta p={p} valida={p.valida} />
                  </li>
                ))}
              </ul>
            )}
            <Paginacion
              param="pagina"
              params={{}}
              pagina={d.pagina}
              paginas={paginasDe(d.total)}
              total={d.total}
              porPagina={POR_PAGINA_TABLA}
              alCambiar={(pagina) => cambiar({ pagina })}
            />
          </>
        )}
      </section>

      <section
        data-resultados
        className={`${tarjeta} px-5 py-4 text-sm sm:px-6`}
      >
        <p className="font-semibold">
          Resumen de {nombreMes(d.resumen.mes)} — {d.resumen.cantidad}{" "}
          {d.resumen.cantidad === 1 ? "intervención" : "intervenciones"} ·{" "}
          {nf.format(d.resumen.horas)} h · {d.resumen.planificadas}%
          planificadas
        </p>
        {d.resumen.porMotivo.length > 0 && (
          <p className="mt-1 text-muted">
            {d.resumen.porMotivo
              .map((x) => `${x.motivo}: ${nf.format(x.horas)} h`)
              .join(" · ")}
          </p>
        )}
      </section>
    </div>
  );
}

function Tarjeta({ p, valida }: { p: FilaLista; valida?: boolean }) {
  const abierta = p.estado === "ABIERTA";
  const tareas = (p.descripcion ?? "").split("\n").filter(Boolean).slice(0, 3);
  const meta = [
    `Resp. ${p.responsable}`,
    p.frente && `Frente ${p.frente}`,
    p.lugar && `Lugar ${p.lugar}`,
    `Horóm. ${nf.format(p.horometroInicio)} → ${p.horometroFin === null ? "…" : nf.format(p.horometroFin)}`,
    p.areaDemora && `Demora ${p.areaDemora}`,
    p.areaParada && `Parada ${p.areaParada}`,
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-1.5 px-5 py-4 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/intervenciones/${p.id}`}
          className="font-mono text-sm font-semibold hover:text-primary"
        >
          {p.codigo}
        </Link>
        <span className="font-mono text-sm font-semibold text-warn">
          {p.equipo}
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-xs font-semibold ${COLOR_MOTIVO(p.motivoCodigo)}`}
        >
          {p.motivoCodigo}
        </span>
        {abierta && (
          <span className="rounded-full bg-bad-soft px-2 py-0.5 text-xs font-semibold text-bad">
            PARADA ABIERTA
          </span>
        )}
        {p.vbEstado && (
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${VB[p.vbEstado].clase}`}
          >
            {VB[p.vbEstado].texto}
          </span>
        )}
        <span className="ml-auto flex gap-2 text-xs">
          <Link href={`/intervenciones/${p.id}`} className={boton.fantasma}>
            Ver
          </Link>
          {!abierta && (
            <a
              href={`/api/intervenciones/${p.id}/pdf`}
              target="_blank"
              rel="noreferrer"
              className={boton.fantasma}
            >
              PDF
            </a>
          )}
        </span>
      </div>
      <p className="text-sm text-muted tabular-nums">
        {p.inicio.slice(11)} → {abierta ? "en curso" : p.fin?.slice(11)}
        {p.duracionHoras !== null &&
          ` · ${nf.format(p.duracionHoras)} h`} ·{" "}
        {p.tipoParada === "PLANIFICADA"
          ? "Planificada"
          : p.tipoParada === "OTROS"
            ? "Otros"
            : "No planificada"}
        {p.sistema && ` · ${p.sistema}`}
      </p>
      {tareas.length > 0 && (
        <ul className="text-sm">
          {tareas.map((t, i) => (
            <li key={i}>- {t}</li>
          ))}
        </ul>
      )}
      {(p.observaciones || p.sintoma) && (
        <p className="text-sm">📌 {p.observaciones ?? p.sintoma}</p>
      )}
      <p className="text-xs text-muted">{meta.join(" · ")}</p>
      {p.vbEstado === "OBSERVADO" && p.vbNota && (
        <p className="text-xs text-bad">
          Observado: {p.vbNota} — corrígelo con Editar.
        </p>
      )}
      {valida && <BotonesVb p={p} />}
    </div>
  );
}

function BotonesVb({ p }: { p: FilaLista }) {
  return (
    <span className="flex gap-2">
      <ModalVb intervencion={p} modo="aprobar" refrescar={false} />
      <ModalVb intervencion={p} modo="observar" refrescar={false} />
    </span>
  );
}

// Tabla de Por validar y Observados (pocas filas: sin paginar, como antes).
function TablaVb({
  filas,
  ultima,
  ancho,
}: {
  filas: FilaLista[];
  ultima: { titulo: string; celda: (p: FilaLista) => ReactNode }[];
  ancho: string;
}) {
  return (
    <div className="overflow-x-auto border-t border-border">
      <table className={`w-full text-sm ${ancho}`}>
        <thead className="bg-surface-2/70 text-left">
          <tr>
            {[
              "N°",
              "Equipo",
              "Motivo",
              "Salida",
              "Responsable",
              "Supervisor",
              ...ultima.map((u) => u.titulo),
            ].map((t, i) => (
              <th key={i} className={th}>
                {t}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {filas.map((p) => (
            <tr key={p.id} className="hover:bg-surface-2/50">
              <td className={td}>
                <Link
                  href={`/intervenciones/${p.id}`}
                  className="font-mono font-semibold hover:text-primary"
                >
                  {p.codigo}
                </Link>
              </td>
              <td className={`${td} font-mono text-[12px]`}>{p.equipo}</td>
              <td className={td}>{p.motivoCodigo}</td>
              <td className={`${td} tabular-nums`}>
                {p.fin?.replace("T", " ") ?? "—"}
              </td>
              <td className={`${td} max-w-40 truncate`}>{p.responsable}</td>
              <td className={`${td} max-w-40 truncate`}>
                {p.supervisor ?? "—"}
              </td>
              {ultima.map((u) => (
                <td key={u.titulo} className={td}>
                  {u.celda(p)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Reportes que esperan V°B°: el supervisor ve los que se le asignaron; el planificador, todos.
function PorValidar({ filas, mias }: { filas: FilaLista[]; mias: number }) {
  return (
    <section data-resultados className={`${tarjeta} overflow-hidden`}>
      <p className="px-5 py-3 text-sm text-muted sm:px-6">
        {mias} {mias === 1 ? "reporte espera" : "reportes esperan"} tu V°B° ·{" "}
        {filas.length - mias} pendientes de otros.
      </p>
      {filas.length === 0 ? (
        <p className="px-5 py-12 text-center text-sm text-muted">
          No hay reportes pendientes de V°B°.
        </p>
      ) : (
        <TablaVb
          filas={filas}
          ancho="min-w-[44rem]"
          ultima={[
            {
              titulo: "V°B°",
              celda: (p) =>
                p.vbEstado && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${VB[p.vbEstado].clase}`}
                  >
                    {VB[p.vbEstado].texto}
                  </span>
                ),
            },
            { titulo: "", celda: (p) => p.valida && <BotonesVb p={p} /> },
          ]}
        />
      )}
    </section>
  );
}

// Reportes observados por el supervisor: quien lo registró (o su responsable) lo corrige y vuelve a «Por validar».
function Observados({ filas }: { filas: FilaLista[] }) {
  return (
    <section data-resultados className={`${tarjeta} overflow-hidden`}>
      <p className="px-5 py-3 text-sm text-muted sm:px-6">
        {filas.length}{" "}
        {filas.length === 1 ? "reporte observado" : "reportes observados"}.
        Corrígelos según la observación y guarda: vuelven al supervisor como
        pendientes.
      </p>
      {filas.length === 0 ? (
        <p className="px-5 py-12 text-center text-sm text-muted">
          No hay reportes observados.
        </p>
      ) : (
        <TablaVb
          filas={filas}
          ancho="min-w-[48rem]"
          ultima={[
            {
              titulo: "Observación",
              celda: (p) => (
                <span className="block max-w-64 text-bad">
                  {p.vbNota ?? "—"}
                </span>
              ),
            },
            {
              titulo: " ",
              celda: (p) =>
                p.corrige && (
                  <Link
                    href={`/intervenciones/${p.id}`}
                    className={boton.primario}
                  >
                    Corregir
                  </Link>
                ),
            },
          ]}
        />
      )}
    </section>
  );
}
