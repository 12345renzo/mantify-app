import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirAccesoEnPagina } from "@/modules/acceso/infrastructure/sesion";
import { listarEquiposPagina } from "@/modules/equipos/application/casos-uso";
import { leerConsultaEquipos } from "@/modules/equipos/application/esquemas";
import { reposEquipos } from "@/modules/equipos/infrastructure";
import { equiposCache } from "@/modules/equipos/ui/equipos-cache";
import { puede } from "@/modules/identidad/domain/permisos";
import { valor } from "@/shared/kernel/result";
import { cacheServidor, Hidratar } from "@/shared/query/servidor";
import { tarjeta } from "@/shared/ui/estilos";
import { IconoEquipo } from "@/shared/ui/iconos";
import type { ParamsUrl } from "@/shared/ui/paginacion";
import { Encabezado, Esqueleto } from "../encabezado";
import { BotonCargando, NuevoEquipo } from "./modales-equipo";
import { ListaEquipos } from "./lista-equipos";
import { ModalImportar } from "./modal-importar";
import { opcionesEquipo } from "./opciones";

export const metadata: Metadata = { title: "Equipos" };

export default function EquiposPage({ searchParams }: PageProps<"/equipos">) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Esqueleto alto="h-16" />
          <Esqueleto alto="h-12" />
          <Esqueleto alto="h-72" cargando="Cargando equipos…" />
        </div>
      }
    >
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenido({
  searchParams,
}: {
  searchParams: Promise<ParamsUrl>;
}) {
  // Lo que pide la URL, con el mismo Zod que el GET (un valor raro cae en su valor por defecto).
  const consulta = leerConsultaEquipos(await searchParams);
  // El acceso y solo esa página van a la vez; los botones (con sus opciones) cargan aparte.
  // La página entra a la caché de React Query con la misma llave que usa la lista en el navegador.
  const acceso = exigirAccesoEnPagina({ accion: "leer", recurso: "flota" });
  const [, r] = await Promise.all([
    acceso,
    reposEquipos().then((repos) => listarEquiposPagina(acceso, consulta, repos)),
  ]);
  const cache = cacheServidor();
  cache.setQueryData(equiposCache.lista(consulta).queryKey, valor(r));

  return (
    <>
      <Encabezado
        icono={IconoEquipo}
        color="var(--mod-equipos)"
        titulo="Equipos"
        descripcion="La flota de tu empresa, su estado y su horómetro."
        acciones={
          <Suspense fallback={<BotonCargando texto="Nuevo equipo" />}>
            <Acciones />
          </Suspense>
        }
      />
      <section className={`${tarjeta} overflow-hidden`}>
        <Hidratar cache={cache}>
          <ListaEquipos inicial={consulta} />
        </Hidratar>
      </section>
    </>
  );
}

async function Acciones() {
  const actor = await exigirAccesoEnPagina(); // en caché: no es otro viaje
  if (!puede(actor.rol, "crear", "flota")) return null;
  // Las opciones del formulario se piden ya y llegan por streaming: el botón sale cuando están.
  const cache = cacheServidor();
  void cache.prefetchQuery({
    ...equiposCache.opciones(),
    queryFn: () => opcionesEquipo(actor).then(valor),
  });
  return (
    <Hidratar cache={cache}>
      <ModalImportar />
      <Suspense fallback={<BotonCargando texto="Nuevo equipo" />}>
        <NuevoEquipo />
      </Suspense>
    </Hidratar>
  );
}
