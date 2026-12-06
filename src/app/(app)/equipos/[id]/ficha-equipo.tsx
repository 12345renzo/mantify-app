"use client";

import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense, useState, type ReactNode } from "react";
import type { Lectura } from "@/modules/equipos/application/repositorios";
import {
  ESTADOS_MOVILIZACION,
  ESTADOS_OPERATIVOS,
  ORIGENES_LECTURA,
} from "@/modules/equipos/domain/equipo";
import { equiposCache } from "@/modules/equipos/ui/equipos-cache";
import { COLOR_ESTADO, formatoHorometro } from "@/modules/equipos/ui/formato";
import { tarjeta } from "@/shared/ui/estilos";
import { IconoEquipo } from "@/shared/ui/iconos";
import { formatoFecha, formatoFechaHora } from "@/shared/ui/formato";
import { Paginacion, paginar, ponerEnUrl } from "@/shared/ui/paginacion";
import { Encabezado } from "../../encabezado";
import {
  BotonCargando,
  BotonMovilizacion,
  EditarEquipo,
  ModalLectura,
} from "../modales-equipo";

type Tab = "datos" | "horometro";

export type PermisosFicha = {
  gestiona: boolean;
  registra: boolean;
  corrige: boolean;
};

// Ficha del equipo desde la caché de React Query (la hidrata la página): editar, movilizar o registrar
// una lectura la vuelve a pedir sola, sin re-pintar la página. Los permisos los decide el servidor.
export function FichaEquipo({
  id,
  permisos: { gestiona, registra, corrige },
  hoy,
  tab,
  pagina,
}: {
  id: string;
  permisos: PermisosFicha;
  hoy: string;
  tab: Tab;
  pagina: string | undefined;
}) {
  const { data } = useSuspenseQuery(equiposCache.ficha(id));
  const { equipo: e, lecturas } = data;
  const desmovilizado = e.estadoMovilizacion === "DESMOVILIZADO";
  const unidad = e.tipoMedidor === "KILOMETROS" ? "km" : "h";
  const actual = formatoHorometro(e.horometroActual, e.tipoMedidor);

  return (
    <>
      <Encabezado
        icono={IconoEquipo}
        color="var(--mod-equipos)"
        titulo={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{e.codigo}</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-normal ${COLOR_ESTADO[e.estadoOperativo]}`}
            >
              {ESTADOS_OPERATIVOS[e.estadoOperativo]}
            </span>
            {e.estadoMovilizacion !== "MOVILIZADO" && (
              <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold tracking-normal text-muted">
                {ESTADOS_MOVILIZACION[e.estadoMovilizacion]}
              </span>
            )}
          </span>
        }
        descripcion={
          <span>
            {e.categoria}
            {(e.marca || e.modelo) &&
              ` · ${[e.marca, e.modelo].filter(Boolean).join(" ")}`}
            {` · ${actual}`}
          </span>
        }
        acciones={
          gestiona && (
            <>
              {!desmovilizado && (
                <Suspense fallback={<BotonCargando texto="Editar datos" />}>
                  <EditarEquipo equipo={e} />
                </Suspense>
              )}
              <BotonMovilizacion
                equipoId={e.id}
                codigo={e.codigo}
                desmovilizado={desmovilizado}
              />
            </>
          )
        }
      />

      {desmovilizado && (
        <p className="mb-6 rounded-xl border border-border bg-surface-2 px-5 py-3.5 text-sm text-muted">
          Equipo desmovilizado: está en inactivos y conserva su historial. No
          admite lecturas nuevas mientras no se vuelva a movilizar.
        </p>
      )}

      <PestanasEquipo
        inicial={tab}
        total={lecturas.length}
        datos={
          <section className={`${tarjeta} p-5 sm:p-6`}>
            <dl className="grid gap-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <Dato etiqueta="Código" valor={e.codigo} mono />
              <Dato etiqueta="Categoría" valor={e.categoria} />
              <Dato etiqueta="Ubicación" valor={e.ubicacion ?? "—"} />
              <Dato etiqueta="Marca" valor={e.marca ?? "—"} />
              <Dato etiqueta="Modelo" valor={e.modelo ?? "—"} />
              <Dato etiqueta="N.º de serie" valor={e.numeroSerie ?? "—"} mono />
              <Dato
                etiqueta="Estado operativo"
                valor={ESTADOS_OPERATIVOS[e.estadoOperativo]}
              />
              <Dato
                etiqueta="Movilización"
                valor={ESTADOS_MOVILIZACION[e.estadoMovilizacion]}
              />
              <Dato
                etiqueta="Código en otro sistema"
                valor={e.idExterno ?? "—"}
                mono
              />
              <Dato etiqueta="Horómetro actual" valor={actual} mono />
              <Dato
                etiqueta="Última lectura"
                valor={
                  e.horometroActualEn
                    ? formatoFechaHora(e.horometroActualEn)
                    : "—"
                }
              />
            </dl>
          </section>
        }
        horometro={
          <section className={`${tarjeta} overflow-hidden`}>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
              <div>
                <p className="text-sm text-muted">Horómetro actual</p>
                <p className="mt-0.5 font-mono text-2xl font-semibold tabular-nums">
                  {actual}
                </p>
              </div>
              {!desmovilizado && (registra || corrige) && (
                <div className="flex flex-wrap items-center gap-4">
                  {corrige && e.horometroActual > 0 && (
                    <ModalLectura
                      equipoId={e.id}
                      actual={actual}
                      unidad={unidad}
                      hoy={hoy}
                      correccion
                    />
                  )}
                  {registra && (
                    <ModalLectura
                      equipoId={e.id}
                      actual={actual}
                      unidad={unidad}
                      hoy={hoy}
                    />
                  )}
                </div>
              )}
            </div>
            <TablaLecturas
              lecturas={lecturas}
              tipoMedidor={e.tipoMedidor}
              paginaInicial={pagina}
            />
          </section>
        }
      />
    </>
  );
}

function Dato({
  etiqueta,
  valor,
  mono,
}: {
  etiqueta: string;
  valor: string;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{etiqueta}</dt>
      <dd
        className={`mt-0.5 truncate font-medium ${mono ? "font-mono tabular-nums" : ""}`}
      >
        {valor}
      </dd>
    </div>
  );
}


// Las dos pestañas llegan ya pintadas desde el servidor: cambiar de una a otra no va al servidor.
export function PestanasEquipo({
  inicial,
  total,
  datos,
  horometro,
}: {
  inicial: Tab;
  total: number;
  datos: ReactNode;
  horometro: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>(inicial);
  const pestaña = (valor: Tab, texto: string) => (
    <button
      type="button"
      onClick={() => {
        setTab(valor);
        ponerEnUrl({ tab: valor === "horometro" ? "horometro" : null });
      }}
      aria-current={tab === valor ? "page" : undefined}
      className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
        tab === valor ? "bg-primary-soft text-fg" : "text-muted hover:text-fg"
      }`}
    >
      {texto}
    </button>
  );
  return (
    <>
      <nav
        aria-label="Secciones del equipo"
        className="mb-6 inline-flex rounded-lg border border-border p-1"
      >
        {pestaña("datos", "Datos")}
        {pestaña("horometro", `Horómetro (${total})`)}
      </nav>
      {tab === "datos" ? datos : horometro}
    </>
  );
}

export function TablaLecturas({
  lecturas,
  tipoMedidor,
  paginaInicial,
}: {
  lecturas: Lectura[];
  tipoMedidor: "HORAS" | "KILOMETROS";
  paginaInicial: string | undefined;
}) {
  const [pagina, setPagina] = useState(paginaInicial);
  if (lecturas.length === 0) {
    return (
      <p className="px-5 py-12 text-center text-sm text-muted">
        Sin lecturas todavía.
      </p>
    );
  }
  const pag = paginar(lecturas, pagina);
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="bg-surface-2/70 text-left">
            <tr>
              {["Fecha", "Lectura", "Origen", "Detalle", "Registrada por"].map(
                (th) => (
                  <th
                    key={th}
                    className={`px-5 py-3 text-[10px] font-semibold tracking-[0.13em] text-muted uppercase ${
                      th === "Lectura" ? "text-right" : ""
                    }`}
                  >
                    {th}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pag.items.map((l) => (
              <tr key={l.id} className={l.esCorreccion ? "bg-bad-soft/40" : ""}>
                <td className="px-5 py-3 whitespace-nowrap tabular-nums">
                  {formatoFecha(l.fecha)}
                </td>
                <td className="px-5 py-3 text-right font-mono text-[12px] whitespace-nowrap tabular-nums">
                  {formatoHorometro(l.valor, tipoMedidor)}
                </td>
                <td className="px-5 py-3 whitespace-nowrap text-muted">
                  {ORIGENES_LECTURA[l.origen]}
                </td>
                <td className="px-5 py-3">
                  {l.esCorreccion ? (
                    <span className="text-bad">
                      <strong className="font-semibold">Corrección:</strong>{" "}
                      {l.motivo}
                    </span>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className="px-5 py-3">
                  <span className="font-medium">{l.autor ?? "Sistema"}</span>
                  <span className="block font-mono text-[11px] text-muted">
                    {formatoFechaHora(l.creadoEn)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginacion
        param="pagina"
        params={{}}
        pagina={pag.pagina}
        paginas={pag.paginas}
        total={pag.total}
        alCambiar={(n) => {
          setPagina(String(n));
          ponerEnUrl({ tab: "horometro", pagina: n });
        }}
      />
    </>
  );
}
