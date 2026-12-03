import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirAccesoEnPagina } from "@/modules/acceso/infrastructure/sesion";
import { sanearBusqueda } from "@/modules/equipos/application/casos-uso";
import { puede } from "@/modules/identidad/domain/permisos";
import {
  opcionesIntervencion,
  reporteIntervenciones,
} from "@/modules/intervenciones/application/casos-uso";
import { fechaUrl } from "@/modules/intervenciones/application/esquemas";
import {
  COLUMNAS_DIARIO,
  filaDiario,
} from "@/modules/intervenciones/application/reportes";
import { ahoraEn } from "@/modules/intervenciones/domain/duracion";
import { reposIntervenciones } from "@/modules/intervenciones/infrastructure";
import { puedeCorregir, puedeImportar, puedeValidar } from "@/modules/intervenciones/domain/acceso";
import { fechaDe } from "@/modules/intervenciones/domain/duracion";
import { diaPorDefecto, filtrar, resumen, tiraSemana } from "@/modules/intervenciones/domain/listado";
import type { Intervencion } from "@/modules/intervenciones/application/repositorios";
import { Paginacion, paginar } from "@/shared/ui/paginacion";
import { hoyEn, sumarDias } from "@/shared/kernel/fechas";
import { boton, campo, campo2, tarjeta } from "@/shared/ui/estilos";
import { formatoFecha } from "@/shared/ui/formato";
import { IconoIntervencion } from "@/shared/ui/iconos";
import { Encabezado, Esqueleto } from "../encabezado";
import { CargaFiltros } from "@/shared/ui/carga-filtros";
import { ModalF40, ModalVb } from "./formulario-f40";
import { ModalExcel } from "./modal-excel";
import { ModalImportar } from "./modales-intervencion";

export const metadata: Metadata = { title: "Registro de intervenciones" };

export default function IntervencionesPage({ searchParams }: PageProps<"/intervenciones">) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Esqueleto alto="h-16" />
          <Esqueleto alto="h-72" cargando="Cargando intervenciones…" />
        </div>
      }
    >
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}

type Params = Record<string, string | string[] | undefined>;
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const VISTAS = {
  registro: "Registro",
  validar: "Por validar",
  observados: "Observados",
} as const;
type Vista = keyof typeof VISTAS;
// El supervisor valida u observa: no tiene la vista de observados (esos vuelven al técnico).
const vistasDe = (rol: string | null): Vista[] =>
  rol === "SUPERVISOR" ? ["registro", "validar"] : ["registro", "validar", "observados"];

const nf = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });
const th =
  "px-4 py-3 text-[10px] font-semibold tracking-[0.13em] text-muted uppercase";
const td = "px-4 py-2.5";

async function Contenido({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const actor = await exigirAccesoEnPagina({
    accion: "leer",
    recurso: "intervenciones",
  });
  const vistas = vistasDe(actor.rol);
  const v = uno(params.vista);
  const vista: Vista = vistas.includes(v as Vista) ? (v as Vista) : "registro";
  // Fecha y hora del servidor en la zona de Perú: el reloj del cliente no decide.
  const hoy = hoyEn("America/Lima");
  const ahora = ahoraEn("America/Lima");
  const registra = puede(actor.rol, "crear", "intervenciones");

  return (
    <>
      <Encabezado
        icono={IconoIntervencion}
        color="var(--mod-intervenciones)"
        titulo="Registro de intervenciones"
        descripcion="Reportes de intervención (formato F-40), V°B° del supervisor, reporte diario y Excel mensual."
        acciones={
          // Aparte: las opciones del formulario no frenan la lista ni los filtros.
          registra && (
            <Suspense fallback={null}>
              <AccionesRegistro ahora={ahora} />
            </Suspense>
          )
        }
      />

      <CargaFiltros texto="Cargando registros…">
      <nav
        aria-label="Vista"
        className="mb-6 inline-flex rounded-lg border border-border bg-surface p-1"
      >
        {vistas.map((clave) => (
          <Link
            key={clave}
            href={clave === "registro" ? "?" : `?vista=${clave}`}
            aria-current={vista === clave ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              vista === clave
                ? "bg-primary-soft text-fg"
                : "text-muted hover:text-fg"
            }`}
          >
            {VISTAS[clave]}
          </Link>
        ))}
      </nav>

      {vista === "registro" && <Registro params={params} hoy={hoy} />}
      {vista === "validar" && <PorValidar hoy={hoy} />}
      {vista === "observados" && <Observados hoy={hoy} />}
      </CargaFiltros>
    </>
  );
}

async function AccionesRegistro({ ahora }: { ahora: string }) {
  const actor = await exigirAccesoEnPagina({ accion: "leer", recurso: "intervenciones" });
  const opciones = await opcionesIntervencion(actor, await reposIntervenciones());
  if (!opciones.ok) throw opciones.error;
  return (
    <>
      {puedeImportar(actor.rol) && <ModalImportar />}
      <ModalF40
        modo="registrar"
        opciones={opciones.value}
        ahora={ahora}
        yo={{ rol: actor.rol, personaId: actor.personaId }}
      />
    </>
  );
}

const VB: Record<string, { texto: string; clase: string }> = {
  PENDIENTE: { texto: "V°B° pendiente", clase: "bg-warn-soft text-warn" },
  APROBADO: { texto: "V°B° aprobado", clase: "bg-ok-soft text-ok" },
  OBSERVADO: { texto: "Observado", clase: "bg-bad-soft text-bad" },
};

// Reportes que esperan V°B°: el supervisor ve los que se le asignaron; el planificador, todos.
async function PorValidar({ hoy }: { hoy: string }) {
  const actor = await exigirAccesoEnPagina({ accion: "leer", recurso: "intervenciones" });
  const r = await reporteIntervenciones(
    actor,
    { desde: sumarDias(hoy, -365), hasta: hoy },
    await reposIntervenciones(),
  );
  if (!r.ok) throw r.error;
  const filas = r.value.filter((p) => p.vbEstado === "PENDIENTE");
  const mias = filas.filter((p) => puedeValidar(actor, p));
  return (
    <section data-resultados className={`${tarjeta} overflow-hidden`}>
      <p className="px-5 py-3 text-sm text-muted sm:px-6">
        {mias.length} {mias.length === 1 ? "reporte espera" : "reportes esperan"} tu V°B° ·{" "}
        {filas.length - mias.length} pendientes de otros.
      </p>
      {filas.length === 0 ? (
        <p className="px-5 py-12 text-center text-sm text-muted">No hay reportes pendientes de V°B°.</p>
      ) : (
        <div className="overflow-x-auto border-t border-border">
          <table className="w-full min-w-[44rem] text-sm">
            <thead className="bg-surface-2/70 text-left">
              <tr>
                {["N°", "Equipo", "Motivo", "Salida", "Responsable", "Supervisor", "V°B°", ""].map((t, i) => (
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
                    <Link href={`/intervenciones/${p.id}`} className="font-mono font-semibold hover:text-primary">
                      {p.codigo}
                    </Link>
                  </td>
                  <td className={`${td} font-mono text-[12px]`}>{p.equipo}</td>
                  <td className={td}>{p.motivoCodigo}</td>
                  <td className={`${td} tabular-nums`}>{p.fin?.replace("T", " ") ?? "—"}</td>
                  <td className={`${td} max-w-40 truncate`}>{p.responsable}</td>
                  <td className={`${td} max-w-40 truncate`}>{p.supervisor ?? "—"}</td>
                  <td className={td}>
                    {p.vbEstado && (
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${VB[p.vbEstado].clase}`}>
                        {VB[p.vbEstado].texto}
                      </span>
                    )}
                  </td>
                  <td className={td}>
                    {puedeValidar(actor, p) && (
                      <span className="flex gap-2">
                        <ModalVb intervencion={p} modo="aprobar" />
                        <ModalVb intervencion={p} modo="observar" />
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const MOTIVOS = ["PM1", "PM2", "PM3", "PM4", "MCI", "MCP", "MEJORATIVO", "PREDICTIVO", "ENGRASE", "INSPECCION", "BACKLOG", "CAMPANA", "OTROS"];
const MODOS = { dia: "Día", mes: "Mes", todas: "Todas" } as const;
type Modo = keyof typeof MODOS;
const esMes = (m: string | undefined) => !!m && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
const finDeMes = (mes: string) => {
  const [a, m] = mes.split("-").map(Number);
  return `${mes}-${String(new Date(Date.UTC(a, m, 0)).getUTCDate()).padStart(2, "0")}`;
};
const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const nombreMes = (mes: string) => `${MESES[Number(mes.slice(5, 7)) - 1]} ${mes.slice(0, 4)}`;

// Lista principal: Día / Mes / Todas, chips de motivo, búsqueda, tira de 7 días, abiertas arriba y resumen del mes.
async function Registro({ params, hoy }: { params: Params; hoy: string }) {
  const actor = await exigirAccesoEnPagina({ accion: "leer", recurso: "intervenciones" });
  const repos = await reposIntervenciones();
  const m = uno(params.modo);
  const modo: Modo = m && m in MODOS ? (m as Modo) : "dia";
  const motivo = MOTIVOS.includes(uno(params.motivo) ?? "") ? uno(params.motivo)! : null;
  const q = sanearBusqueda(uno(params.q));
  const tabla = uno(params.tabla) === "1";
  // Un año hacia atrás cubre la tira, "Todas", el salto al último día y el resumen del mes en curso.
  const r = await reporteIntervenciones(actor, { desde: sumarDias(hoy, -365), hasta: hoy, abiertas: true }, repos);
  if (!r.ok) throw r.error;
  const anio = r.value;
  const f = fechaUrl.safeParse(uno(params.fecha));
  const fecha = f.success && f.data <= hoy ? f.data : diaPorDefecto(anio, hoy);
  const mesUrl = uno(params.mes);
  const mes = esMes(mesUrl) && mesUrl! <= hoy.slice(0, 7) ? mesUrl! : fecha.slice(0, 7);
  const [desde, hasta] =
    modo === "dia" ? [fecha, fecha] : modo === "mes" ? [`${mes}-01`, finDeMes(mes)] : [sumarDias(hoy, -365), hoy];
  // Un mes de hace más de un año se consulta aparte.
  const base =
    desde < sumarDias(hoy, -365)
      ? await reporteIntervenciones(actor, { desde, hasta }, repos).then((x) => (x.ok ? x.value : []))
      : anio;
  const enRango = base.filter((p) => p.estado === "CERRADA" && fechaDe(p.inicio) >= desde && fechaDe(p.inicio) <= hasta);
  const filas = filtrar(enRango, { motivo, q });
  // Mes y Todas: de la más reciente a la más antigua; el día, en orden de parada.
  if (modo !== "dia") filas.reverse();
  const pag = paginar(filas, params.pag);
  const abiertas = filtrar(anio.filter((p) => p.estado === "ABIERTA"), { motivo, q });
  const mesResumen = modo === "mes" ? mes : fecha.slice(0, 7);
  const res = resumen(base.filter((p) => fechaDe(p.inicio).startsWith(mesResumen)));
  const horas = filas.reduce((x, p) => x + (p.duracionHoras ?? 0), 0);
  const url = (cambios: Record<string, string | null>) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries({ modo, fecha: modo === "dia" ? fecha : null, mes: modo === "mes" ? mes : null, motivo, q, tabla: tabla ? "1" : null, ...cambios })) {
      if (v) qs.set(k, v);
    }
    return `?${qs.toString()}`;
  };
  const chip = (activo: boolean) =>
    `rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors ${activo ? "border-primary bg-primary-soft text-fg" : "border-border text-muted hover:text-fg"}`;
  const titulo =
    modo === "dia" ? `Intervenciones del ${formatoFecha(fecha)}` : modo === "mes" ? `Intervenciones de ${nombreMes(mes)}` : "Todas las intervenciones (último año)";

  return (
    <div className="flex flex-col gap-5">
      <section className={`${tarjeta} flex flex-col gap-4 p-5 sm:p-6`}>
        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label="Período" className="inline-flex rounded-lg border border-border bg-surface p-1">
            {(Object.keys(MODOS) as Modo[]).map((k) => (
              <Link
                key={k}
                href={url({ modo: k, pag: null })}
                aria-current={modo === k ? "page" : undefined}
                className={`rounded-md px-3 py-1.5 text-sm font-medium ${modo === k ? "bg-primary-soft text-fg" : "text-muted hover:text-fg"}`}
              >
                {MODOS[k]}
              </Link>
            ))}
          </nav>
          {modo === "dia" && (
            <>
              <Link href={url({ fecha: sumarDias(fecha, -1) })} className={boton.secundario} aria-label="Día anterior">
                ◀
              </Link>
              {fecha < hoy ? (
                <Link href={url({ fecha: sumarDias(fecha, 1) })} className={boton.secundario} aria-label="Día siguiente">
                  ▶
                </Link>
              ) : (
                <span className={`${boton.secundario} pointer-events-none opacity-50`} aria-hidden>
                  ▶
                </span>
              )}
            </>
          )}
          <form className="flex w-full flex-wrap items-stretch gap-2 sm:w-auto" role="search">
            <input type="hidden" name="modo" value={modo} />
            {motivo && <input type="hidden" name="motivo" value={motivo} />}
            {tabla && <input type="hidden" name="tabla" value="1" />}
            {modo === "dia" && (
              <input name="fecha" type="date" max={hoy} defaultValue={fecha} aria-label="Día" className={`${campo2} w-full sm:w-auto`} />
            )}
            {modo === "mes" && (
              <input name="mes" type="month" max={hoy.slice(0, 7)} defaultValue={mes} aria-label="Mes" className={`${campo2} w-full sm:w-auto`} />
            )}
            <input
              name="q"
              type="search"
              maxLength={40}
              defaultValue={q ?? ""}
              placeholder="N°, código, sistema, responsable…"
              aria-label="Buscar"
              className={`${campo} min-w-0 flex-1 sm:w-64 sm:flex-none`}
            />
            <button type="submit" className={boton.secundario}>
              Ver
            </button>
          </form>
          <div className="ml-auto flex flex-wrap gap-2">
            <Link href={url({ tabla: tabla ? null : "1" })} className={boton.secundario}>
              {tabla ? "Tarjetas" : "Tabla"}
            </Link>
            <a href={`/api/intervenciones/diario?fecha=${fecha}`} className={boton.secundario} download>
              PDF día
            </a>
            <ModalExcel hoy={hoy} />
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5" aria-label="Motivo">
          <Link href={url({ motivo: null, pag: null })} className={chip(!motivo)}>
            Todos
          </Link>
          {MOTIVOS.map((c) => (
            <Link key={c} href={url({ motivo: c, pag: null })} className={chip(motivo === c)}>
              {c}
            </Link>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5" aria-label="Últimos 7 días">
          {tiraSemana(anio, hoy).map((d) => (
            <Link
              key={d.dia}
              href={url({ modo: "dia", fecha: d.dia, pag: null })}
              className={`rounded-lg border px-2.5 py-1 text-xs tabular-nums ${modo === "dia" && d.dia === fecha ? "border-warn bg-warn-soft font-semibold" : "border-border text-muted hover:text-fg"}`}
            >
              {ddmm(d.dia)} · {d.n}
            </Link>
          ))}
        </div>
      </section>

      {abiertas.length > 0 && (
        <section data-resultados className={`${tarjeta} overflow-hidden border-bad/50`}>
          <h2 className="border-b border-border px-5 py-3 text-sm font-semibold text-bad sm:px-6">
            Paradas abiertas ({abiertas.length})
          </h2>
          <ul className="divide-y divide-border">
            {abiertas.map((p) => (
              <Tarjeta key={p.id} p={p} />
            ))}
          </ul>
        </section>
      )}

      <section data-resultados className={`${tarjeta} overflow-hidden`}>
        <h2 className="border-b border-border px-5 py-3 text-sm font-semibold sm:px-6">
          {titulo} · {filas.length} · {nf.format(horas)} h{(motivo || q) && " (filtrado)"}
        </h2>
        {filas.length === 0 ? (
          <p className="px-5 py-12 text-center text-sm text-muted">
            No hay intervenciones con esos criterios. Usa Mes o Todas para ver más.
          </p>
        ) : tabla ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[64rem] text-sm">
              <thead className="bg-surface-2/70 text-left">
                <tr>
                  {[...COLUMNAS_DIARIO.map((c) => c.titulo), "V°B°"].map((t) => (
                    <th key={t} className={th}>
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {pag.items.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-2/50">
                    {filaDiario(p).map((celda, i) => (
                      <td key={i} className={`${td} ${i === 9 ? "max-w-64 truncate" : "whitespace-nowrap"}`}>
                        {i === 0 ? (
                          <Link href={`/intervenciones/${p.id}`} className="font-mono font-semibold hover:text-primary">
                            {celda}
                          </Link>
                        ) : (
                          celda
                        )}
                      </td>
                    ))}
                    <td className={td}>{p.vbEstado ? VB[p.vbEstado].texto : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {pag.items.map((p) => (
              <Tarjeta key={p.id} p={p} valida={puedeValidar(actor, p)} />
            ))}
          </ul>
        )}
        <Paginacion param="pag" params={params} pagina={pag.pagina} paginas={pag.paginas} total={pag.total} />
      </section>

      <section data-resultados className={`${tarjeta} px-5 py-4 text-sm sm:px-6`}>
        <p className="font-semibold">
          Resumen de {nombreMes(mesResumen)} — {res.cantidad} {res.cantidad === 1 ? "intervención" : "intervenciones"} ·{" "}
          {nf.format(res.horas)} h · {res.planificadas}% planificadas
        </p>
        {res.porMotivo.length > 0 && (
          <p className="mt-1 text-muted">{res.porMotivo.map((x) => `${x.motivo}: ${nf.format(x.horas)} h`).join(" · ")}</p>
        )}
      </section>
    </div>
  );
}

const COLOR_MOTIVO = (c: string) =>
  c === "MCI" ? "bg-bad-soft text-bad" : c === "ENGRASE" ? "bg-ok-soft text-ok" : "bg-primary-soft text-fg";

function Tarjeta({ p, valida }: { p: Intervencion; valida?: boolean }) {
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
    <li className="flex flex-col gap-1.5 px-5 py-4 sm:px-6">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={`/intervenciones/${p.id}`} className="font-mono text-sm font-semibold hover:text-primary">
          {p.codigo}
        </Link>
        <span className="font-mono text-sm font-semibold text-warn">{p.equipo}</span>
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${COLOR_MOTIVO(p.motivoCodigo)}`}>{p.motivoCodigo}</span>
        {abierta && <span className="rounded-full bg-bad-soft px-2 py-0.5 text-xs font-semibold text-bad">PARADA ABIERTA</span>}
        {p.vbEstado && (
          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${VB[p.vbEstado].clase}`}>{VB[p.vbEstado].texto}</span>
        )}
        <span className="ml-auto flex gap-2 text-xs">
          <Link href={`/intervenciones/${p.id}`} className={boton.fantasma}>
            Ver
          </Link>
          {!abierta && (
            <a href={`/api/intervenciones/${p.id}/pdf`} target="_blank" rel="noreferrer" className={boton.fantasma}>
              PDF
            </a>
          )}
        </span>
      </div>
      <p className="text-sm text-muted tabular-nums">
        {p.inicio.slice(11)} → {abierta ? "en curso" : p.fin?.slice(11)}
        {p.duracionHoras !== null && ` · ${nf.format(p.duracionHoras)} h`} ·{" "}
        {p.tipoParada === "PLANIFICADA" ? "Planificada" : p.tipoParada === "OTROS" ? "Otros" : "No planificada"}
        {p.sistema && ` · ${p.sistema}`}
      </p>
      {tareas.length > 0 && (
        <ul className="text-sm">
          {tareas.map((t, i) => (
            <li key={i}>- {t}</li>
          ))}
        </ul>
      )}
      {(p.observaciones || p.sintoma) && <p className="text-sm">📌 {p.observaciones ?? p.sintoma}</p>}
      <p className="text-xs text-muted">{meta.join(" · ")}</p>
      {p.vbEstado === "OBSERVADO" && p.vbNota && (
        <p className="text-xs text-bad">Observado: {p.vbNota} — corrígelo con Editar.</p>
      )}
      {valida && (
        <span className="flex gap-2">
          <ModalVb intervencion={p} modo="aprobar" />
          <ModalVb intervencion={p} modo="observar" />
        </span>
      )}
    </li>
  );
}

// Reportes observados por el supervisor: quien lo registró (o su responsable) lo corrige y vuelve a «Por validar».
async function Observados({ hoy }: { hoy: string }) {
  const actor = await exigirAccesoEnPagina({ accion: "leer", recurso: "intervenciones" });
  const r = await reporteIntervenciones(
    actor,
    { desde: sumarDias(hoy, -365), hasta: hoy },
    await reposIntervenciones(),
  );
  if (!r.ok) throw r.error;
  const filas = r.value.filter((p) => p.vbEstado === "OBSERVADO");
  return (
    <section data-resultados className={`${tarjeta} overflow-hidden`}>
      <p className="px-5 py-3 text-sm text-muted sm:px-6">
        {filas.length} {filas.length === 1 ? "reporte observado" : "reportes observados"}. Corrígelos según la
        observación y guarda: vuelven al supervisor como pendientes.
      </p>
      {filas.length === 0 ? (
        <p className="px-5 py-12 text-center text-sm text-muted">No hay reportes observados.</p>
      ) : (
        <div className="overflow-x-auto border-t border-border">
          <table className="w-full min-w-[48rem] text-sm">
            <thead className="bg-surface-2/70 text-left">
              <tr>
                {["N°", "Equipo", "Motivo", "Salida", "Responsable", "Supervisor", "Observación", ""].map((t, i) => (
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
                    <Link href={`/intervenciones/${p.id}`} className="font-mono font-semibold hover:text-primary">
                      {p.codigo}
                    </Link>
                  </td>
                  <td className={`${td} font-mono text-[12px]`}>{p.equipo}</td>
                  <td className={td}>{p.motivoCodigo}</td>
                  <td className={`${td} tabular-nums`}>{p.fin?.replace("T", " ") ?? "—"}</td>
                  <td className={`${td} max-w-40 truncate`}>{p.responsable}</td>
                  <td className={`${td} max-w-40 truncate`}>{p.supervisor ?? "—"}</td>
                  <td className={`${td} max-w-64 text-bad`}>{p.vbNota ?? "—"}</td>
                  <td className={td}>
                    {puedeCorregir(actor, p) && (
                      <Link href={`/intervenciones/${p.id}`} className={boton.primario}>
                        Corregir
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
