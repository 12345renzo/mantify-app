import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirSuperadminEnPagina } from "@/modules/acceso/infrastructure/sesion";
import { listarEmpresasPagina } from "@/modules/plataforma/application/consultas";
import { leerConsultaEmpresas } from "@/modules/plataforma/application/esquemas";
import { empresasCache } from "@/modules/plataforma/ui/empresas-cache";
import { valor } from "@/shared/kernel/result";
import { cacheServidor, Hidratar } from "@/shared/query/servidor";
import { reposPlataforma } from "@/modules/plataforma/infrastructure";
import { hoyEn } from "@/shared/kernel/fechas";
import { IconoEmpresa } from "@/shared/ui/iconos";
import type { ParamsUrl } from "@/shared/ui/paginacion";
import { Encabezado, Esqueleto } from "../encabezado";
import { ListaEmpresas } from "./lista-empresas";
import {
  BotonNuevaEmpresa,
  BotonNuevaEmpresaCargando,
} from "./boton-nueva-empresa";

export const metadata: Metadata = { title: "Empresas" };

export default function EmpresasPage({ searchParams }: PageProps<"/empresas">) {
  return (
    <>
      <Encabezado
        icono={IconoEmpresa}
        color="var(--mod-plataforma)"
        titulo="Empresas"
        descripcion="Cada empresa con su RUC, plan y estado de membresía."
        acciones={
          <Suspense fallback={<BotonNuevaEmpresaCargando />}>
            <BotonNuevaEmpresa />
          </Suspense>
        }
      />
      <Suspense
        fallback={<Esqueleto alto="h-80" cargando="Cargando empresas…" />}
      >
        <TablaEmpresas searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function TablaEmpresas({
  searchParams,
}: {
  searchParams: Promise<ParamsUrl>;
}) {
  // Lo que pide la URL, con el mismo Zod que el GET.
  const consulta = leerConsultaEmpresas(await searchParams);
  // Acceso y solo esa página a la vez: se usa solo si es superadmin (si no, redirige y se descarta).
  const acceso = exigirSuperadminEnPagina();
  const { lector } = await reposPlataforma();
  const [, r] = await Promise.all([acceso, listarEmpresasPagina(acceso, consulta, lector)]);
  const cache = cacheServidor();
  cache.setQueryData(empresasCache.lista(consulta).queryKey, valor(r));
  return (
    <Hidratar cache={cache}>
      <ListaEmpresas inicial={consulta} hoy={hoyEn("America/Lima")} />
    </Hidratar>
  );
}
