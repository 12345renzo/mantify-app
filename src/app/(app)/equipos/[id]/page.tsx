import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { exigirAccesoEnPagina } from "@/modules/acceso/infrastructure/sesion";
import { verEquipo } from "@/modules/equipos/application/casos-uso";
import {
  ESTADOS_MOVILIZACION,
  ESTADOS_OPERATIVOS,
} from "@/modules/equipos/domain/equipo";
import { reposEquipos } from "@/modules/equipos/infrastructure";
import { COLOR_ESTADO, formatoHorometro } from "@/modules/equipos/ui/formato";
import { puede } from "@/modules/identidad/domain/permisos";
import { hoyEn } from "@/shared/kernel/fechas";
import { tarjeta } from "@/shared/ui/estilos";
import { formatoFechaHora } from "@/shared/ui/formato";
import { IconoAtras, IconoEquipo } from "@/shared/ui/iconos";
import type { ParamsUrl } from "@/shared/ui/paginacion";
import { Encabezado, Esqueleto } from "../../encabezado";
import {
  BotonCargando,
  BotonMovilizacion,
  ModalEquipo,
  ModalLectura,
} from "../modales-equipo";
import type { EquipoDetalle } from "@/modules/equipos/application/repositorios";
import { opcionesEquipo } from "../opciones";
import { PestanasEquipo, TablaLecturas } from "./ficha-equipo";

export const metadata: Metadata = { title: "Equipo" };

export default function EquipoPage({
  params,
  searchParams,
}: PageProps<"/equipos/[id]">) {
  return (
    <>
      <Link
        href="/equipos"
        className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg"
      >
        <IconoAtras width={16} height={16} />
        Equipos
      </Link>
      <Suspense
        fallback={
          <div className="flex flex-col gap-6">
            <Esqueleto alto="h-16" />
            <Esqueleto alto="h-72" cargando="Cargando equipo…" />
          </div>
        }
      >
        <Ficha params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Ficha({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<ParamsUrl>;
}) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (!z.uuid().safeParse(id).success) notFound();
  // El acceso y el equipo van a la vez; el modal de edición (con sus opciones) carga aparte.
  const acceso = exigirAccesoEnPagina({ accion: "leer", recurso: "flota" });
  const [actor, r] = await Promise.all([
    acceso,
    reposEquipos().then((repos) => verEquipo(acceso, id, repos)),
  ]);
  const gestiona = puede(actor.rol, "editar", "flota");
  if (!r.ok) throw r.error;
  if (!r.value) notFound();
  const { equipo: e, lecturas } = r.value;

  const registra = puede(actor.rol, "crear", "horometro");
  const corrige = puede(actor.rol, "editar", "horometro");
  const desmovilizado = e.estadoMovilizacion === "DESMOVILIZADO";
  const unidad = e.tipoMedidor === "KILOMETROS" ? "km" : "h";
  const actual = formatoHorometro(e.horometroActual, e.tipoMedidor);
  const hoy = hoyEn("America/Lima");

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
        inicial={sp.tab === "horometro" ? "horometro" : "datos"}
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
              paginaInicial={
                Array.isArray(sp.pagina) ? sp.pagina[0] : sp.pagina
              }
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

async function EditarEquipo({ equipo }: { equipo: EquipoDetalle }) {
  const opciones = await opcionesEquipo(await exigirAccesoEnPagina()); // actor en caché
  return (
    <ModalEquipo
      equipo={equipo}
      categorias={opciones.categorias}
      ubicaciones={opciones.ubicaciones}
    />
  );
}
