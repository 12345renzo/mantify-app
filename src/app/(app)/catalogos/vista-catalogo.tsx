import { redirect } from "next/navigation";
import { exigirAccesoEnPagina } from "@/modules/acceso/infrastructure/sesion";
import { listarCatalogoPagina } from "@/modules/catalogos/application/casos-uso";
import { leerConsultaCatalogo } from "@/modules/catalogos/application/esquemas";
import { puedeVerCatalogo } from "@/modules/catalogos/domain/catalogos";
import { reposCatalogos } from "@/modules/catalogos/infrastructure";
import { catalogosCache } from "@/modules/catalogos/ui/catalogos-cache";
import { puede } from "@/modules/identidad/domain/permisos";
import { valor } from "@/shared/kernel/result";
import { cacheServidor, Hidratar } from "@/shared/query/servidor";
import { IconoCatalogo } from "@/shared/ui/iconos";
import type { ParamsUrl } from "@/shared/ui/paginacion";
import { Encabezado, Esqueleto } from "../encabezado";
import { ListaCatalogo } from "./lista-catalogo";

// Catálogos y Cargos: las listas de la empresa que usan los formularios. Editar es de quien puede crear
// catálogos (el planificador); los cargos solo los ven planificador y gerente.
export async function VistaCatalogo({ searchParams }: { searchParams: Promise<ParamsUrl> }) {
  // Lo que pide la URL, con el mismo Zod que el GET (un valor raro cae en su valor por defecto).
  const consulta = leerConsultaCatalogo(await searchParams);
  // El acceso y solo esa página van a la vez; entra a la caché con la misma llave que usa el navegador.
  const acceso = exigirAccesoEnPagina({ accion: "leer", recurso: "catalogos" });
  const [actor, r] = await Promise.all([
    acceso,
    reposCatalogos().then((repos) => listarCatalogoPagina(acceso, consulta, repos)),
  ]);
  // ?c=cargos sin permiso (técnico, supervisor): a la pantalla normal, sin datos.
  if (!puedeVerCatalogo(consulta.c, actor.rol)) redirect("/catalogos");
  const cache = cacheServidor();
  cache.setQueryData(catalogosCache.lista(consulta).queryKey, valor(r));

  return (
    <>
      <Encabezado
        icono={IconoCatalogo}
        color="var(--mod-catalogos)"
        titulo="Catálogos y Cargos"
        descripcion="Listas de tu empresa que usan los formularios, y los cargos del personal. Cambiarlas no afecta a otras empresas."
      />
      <Hidratar cache={cache}>
        <ListaCatalogo
          inicial={consulta}
          gestiona={puede(actor.rol, "crear", "catalogos")}
          verCargos={puedeVerCatalogo("cargos", actor.rol)}
        />
      </Hidratar>
    </>
  );
}

export function Cargando({ texto }: { texto: string }) {
  return (
    <div className="flex flex-col gap-6">
      <Esqueleto alto="h-16" />
      <Esqueleto alto="h-80" cargando={texto} />
    </div>
  );
}
