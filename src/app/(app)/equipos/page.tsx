import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirAccesoEnPagina } from "@/modules/acceso/infrastructure/sesion";
import { listarEquipos } from "@/modules/equipos/application/casos-uso";
import { reposEquipos } from "@/modules/equipos/infrastructure";
import { puede } from "@/modules/identidad/domain/permisos";
import { tarjeta } from "@/shared/ui/estilos";
import { IconoEquipo } from "@/shared/ui/iconos";
import type { ParamsUrl } from "@/shared/ui/paginacion";
import { Encabezado, Esqueleto } from "../encabezado";
import { BotonCargando, ModalEquipo } from "./modales-equipo";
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

const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function Contenido({
  searchParams,
}: {
  searchParams: Promise<ParamsUrl>;
}) {
  const params = await searchParams;
  // El acceso y la flota van a la vez; los botones (con sus opciones) cargan aparte.
  // Toda la flota llega de una vez: pestañas, búsqueda y páginas se filtran en el navegador.
  const acceso = exigirAccesoEnPagina({ accion: "leer", recurso: "flota" });
  const [, r] = await Promise.all([
    acceso,
    reposEquipos().then((repos) => listarEquipos(acceso, repos)),
  ]);
  if (!r.ok) throw r.error;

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
        <ListaEquipos
          filas={r.value}
          inicial={{
            vista:
              uno(params.vista) === "inactivos" || uno(params.vista) === "todos"
                ? (uno(params.vista) as "inactivos" | "todos")
                : "activos",
            q: uno(params.q) ?? "",
            pagina: uno(params.pagina),
          }}
        />
      </section>
    </>
  );
}

async function Acciones() {
  const actor = await exigirAccesoEnPagina(); // en caché: no es otro viaje
  if (!puede(actor.rol, "crear", "flota")) return null;
  const opciones = await opcionesEquipo(actor);
  return (
    <>
      <ModalImportar />
      <ModalEquipo
        categorias={opciones.categorias}
        ubicaciones={opciones.ubicaciones}
      />
    </>
  );
}
