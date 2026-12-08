import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { exigirAccesoEnPagina } from "@/modules/acceso/infrastructure/sesion";
import { verReporte } from "@/modules/estatus/application/casos-uso";
import { reposEstatus } from "@/modules/estatus/infrastructure";
import { estatusCache } from "@/modules/estatus/ui/estatus-cache";
import { puede } from "@/modules/identidad/domain/permisos";
import { esFechaISO } from "@/shared/kernel/fechas";
import { cacheServidor, Hidratar } from "@/shared/query/servidor";
import { boton, tarjeta } from "@/shared/ui/estilos";
import { formatoFecha } from "@/shared/ui/formato";
import { Esqueleto } from "../../encabezado";
import { ReporteEstatusVista } from "./reporte-estatus";

export const metadata: Metadata = { title: "Reporte del día · Estatus de equipos" };

export default function ReporteEstatusPage({ params }: PageProps<"/estatus/[fecha]">) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Esqueleto alto="h-14" />
          <Esqueleto alto="h-32" />
          <Esqueleto alto="h-96" cargando="Cargando reporte…" />
        </div>
      }
    >
      <Contenido params={params} />
    </Suspense>
  );
}

async function Contenido({ params }: { params: PageProps<"/estatus/[fecha]">["params"] }) {
  const { fecha } = await params;
  const acceso = exigirAccesoEnPagina({ accion: "leer", recurso: "estatus" });
  const [actor, r] = await Promise.all([
    acceso,
    esFechaISO(fecha) ? reposEstatus().then((repos) => verReporte(acceso, fecha, repos)) : null,
  ]);
  if (!r || (!r.ok && r.error.code === "NOT_FOUND")) {
    return (
      <section className={`${tarjeta} mx-auto max-w-lg p-6 text-center`}>
        <p className="font-semibold">
          No hay reporte para {esFechaISO(fecha) ? `el ${formatoFecha(fecha)}` : "esa fecha"}.
        </p>
        <Link href="/estatus" className={`${boton.secundario} mt-4 min-h-11`}>
          Volver a Estatus de equipos
        </Link>
      </section>
    );
  }
  if (!r.ok) throw r.error;
  const cache = cacheServidor();
  cache.setQueryData(estatusCache.reporte(fecha).queryKey, r.value);
  return (
    <Hidratar cache={cache}>
      <ReporteEstatusVista
        fecha={fecha}
        puedeEditar={puede(actor.rol, "editar", "estatus")}
        puedeEliminar={puede(actor.rol, "dar_baja", "estatus")}
        puedeCerrar={puede(actor.rol, "editar", "estatus_cierre")}
        puedeCrearUbicacion={puede(actor.rol, "crear", "catalogos")}
        yo={actor.personaId}
      />
    </Hidratar>
  );
}
