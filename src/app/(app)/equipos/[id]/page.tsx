import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { exigirAccesoEnPagina } from "@/modules/acceso/infrastructure/sesion";
import { verEquipo } from "@/modules/equipos/application/casos-uso";
import { reposEquipos } from "@/modules/equipos/infrastructure";
import { equiposCache } from "@/modules/equipos/ui/equipos-cache";
import { puede } from "@/modules/identidad/domain/permisos";
import { hoyEn } from "@/shared/kernel/fechas";
import { valor } from "@/shared/kernel/result";
import { cacheServidor, Hidratar } from "@/shared/query/servidor";
import { IconoAtras } from "@/shared/ui/iconos";
import type { ParamsUrl } from "@/shared/ui/paginacion";
import { Esqueleto } from "../../encabezado";
import { opcionesEquipo } from "../opciones";
import { FichaEquipo, type PermisosFicha } from "./ficha-equipo";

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
  // El acceso y el equipo van a la vez; las opciones del formulario de edición llegan aparte (streaming).
  const acceso = exigirAccesoEnPagina({ accion: "leer", recurso: "flota" });
  const [actor, r] = await Promise.all([
    acceso,
    reposEquipos().then((repos) => verEquipo(acceso, id, repos)),
  ]);
  const ficha = valor(r);
  if (!ficha) notFound();

  const permisos: PermisosFicha = {
    gestiona: puede(actor.rol, "editar", "flota"),
    registra: puede(actor.rol, "crear", "horometro"),
    corrige: puede(actor.rol, "editar", "horometro"),
  };
  const cache = cacheServidor();
  cache.setQueryData(equiposCache.ficha(id).queryKey, ficha);
  if (permisos.gestiona) {
    void cache.prefetchQuery({
      ...equiposCache.opciones(),
      queryFn: () => opcionesEquipo(actor).then(valor),
    });
  }
  const pagina = Array.isArray(sp.pagina) ? sp.pagina[0] : sp.pagina;

  return (
    <Hidratar cache={cache}>
      <FichaEquipo
        id={id}
        permisos={permisos}
        hoy={hoyEn("America/Lima")}
        tab={sp.tab === "horometro" ? "horometro" : "datos"}
        pagina={pagina}
      />
    </Hidratar>
  );
}
