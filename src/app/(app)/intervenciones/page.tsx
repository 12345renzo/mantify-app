import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { exigirAccesoEnPagina } from "@/modules/acceso/infrastructure/sesion";
import { puede } from "@/modules/identidad/domain/permisos";
import {
  listarIntervenciones,
  opcionesIntervencion,
} from "@/modules/intervenciones/application/casos-uso";
import { leerConsultaIntervenciones } from "@/modules/intervenciones/application/esquemas";
import { puedeImportar } from "@/modules/intervenciones/domain/acceso";
import { ahoraEn } from "@/modules/intervenciones/domain/duracion";
import { reposIntervenciones } from "@/modules/intervenciones/infrastructure";
import { intervencionesCache } from "@/modules/intervenciones/ui/intervenciones-cache";
import { hoyEn } from "@/shared/kernel/fechas";
import { valor } from "@/shared/kernel/result";
import { cacheServidor, Hidratar } from "@/shared/query/servidor";
import { IconoIntervencion } from "@/shared/ui/iconos";
import { Encabezado, Esqueleto } from "../encabezado";
import { ModalF40 } from "./formulario-f40";
import { ListaIntervenciones } from "./lista-intervenciones";
import { ModalImportar } from "./modales-intervencion";

export const metadata: Metadata = { title: "Registro de intervenciones" };

export default function IntervencionesPage({
  searchParams,
}: PageProps<"/intervenciones">) {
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

async function Contenido({
  searchParams,
}: {
  searchParams: PageProps<"/intervenciones">["searchParams"];
}) {
  // Lo que pide la URL, con el mismo Zod que el GET (un valor raro cae en su valor por defecto).
  const consulta = leerConsultaIntervenciones(await searchParams);
  // Fecha y hora del servidor en la zona de Perú, en cada pedido (no al prerenderizar): el reloj del
  // cliente no decide.
  await connection();
  const hoy = hoyEn("America/Lima");
  // El acceso y la lista van a la vez; la lista entra a la caché de React Query con la misma llave que usa
  // el navegador. Los botones (con las opciones del formulario) cargan aparte.
  const acceso = exigirAccesoEnPagina({
    accion: "leer",
    recurso: "intervenciones",
  });
  const [actor, r] = await Promise.all([
    acceso,
    reposIntervenciones().then((repos) =>
      listarIntervenciones(acceso, consulta, repos, hoy),
    ),
  ]);
  const cache = cacheServidor();
  cache.setQueryData(intervencionesCache.lista(consulta).queryKey, valor(r));

  return (
    <>
      <Encabezado
        icono={IconoIntervencion}
        color="var(--mod-intervenciones)"
        titulo="Registro de intervenciones"
        descripcion="Reportes de intervención (formato F-40), V°B° del supervisor, reporte diario y Excel mensual."
        acciones={
          puede(actor.rol, "crear", "intervenciones") && (
            <Suspense fallback={null}>
              <AccionesRegistro />
            </Suspense>
          )
        }
      />
      <Hidratar cache={cache}>
        <ListaIntervenciones inicial={consulta} rol={actor.rol} hoy={hoy} />
      </Hidratar>
    </>
  );
}

async function AccionesRegistro() {
  const actor = await exigirAccesoEnPagina(); // en caché: no es otro viaje
  const opciones = await opcionesIntervencion(
    actor,
    await reposIntervenciones(),
  );
  if (!opciones.ok) throw opciones.error;
  return (
    <>
      {puedeImportar(actor.rol) && <ModalImportar />}
      <ModalF40
        modo="registrar"
        opciones={opciones.value}
        ahora={ahoraEn("America/Lima")}
        yo={{ rol: actor.rol, personaId: actor.personaId }}
        refrescar={false}
      />
    </>
  );
}
