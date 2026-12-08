import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { exigirAccesoEnPagina } from "@/modules/acceso/infrastructure/sesion";
import { puede } from "@/modules/identidad/domain/permisos";
import { inicioEstatus } from "@/modules/estatus/application/casos-uso";
import { reposEstatus } from "@/modules/estatus/infrastructure";
import { estatusCache } from "@/modules/estatus/ui/estatus-cache";
import { valor } from "@/shared/kernel/result";
import { cacheServidor, Hidratar } from "@/shared/query/servidor";
import { IconoEstatus } from "@/shared/ui/iconos";
import { Encabezado, Esqueleto } from "../encabezado";
import { InicioEstatus } from "./inicio-estatus";

export const metadata: Metadata = { title: "Estatus de equipos" };

export default function EstatusPage() {
  return (
    <>
      <Encabezado
        icono={IconoEstatus}
        color="var(--mod-estatus)"
        titulo="Estatus de equipos"
        descripcion="Reporte diario de la flota: estado de cada equipo, horas paradas, motivo y ubicación."
      />
      <Suspense
        fallback={
          <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
            <Esqueleto alto="h-56" />
            <Esqueleto alto="h-80" cargando="Cargando reportes…" />
          </div>
        }
      >
        <Contenido />
      </Suspense>
    </>
  );
}

async function Contenido() {
  // «Hoy» en la zona de la empresa, en cada pedido (no al prerenderizar).
  await connection();
  const acceso = exigirAccesoEnPagina({ accion: "leer", recurso: "estatus" });
  const [actor, r] = await Promise.all([
    acceso,
    reposEstatus().then((repos) => inicioEstatus(acceso, repos)),
  ]);
  const cache = cacheServidor();
  cache.setQueryData(estatusCache.inicio.queryKey, valor(r));
  return (
    <Hidratar cache={cache}>
      <InicioEstatus puedeCrear={puede(actor.rol, "crear", "estatus")} />
    </Hidratar>
  );
}
