import type { Metadata } from "next";
import { Suspense } from "react";
import { exigirAccesoEnPagina } from "@/modules/acceso/infrastructure/sesion";
import {
  listarCuentas,
  listarPersonas,
  verResumenPersonal,
} from "@/modules/identidad/application/consultas";
import {
  leerConsultaCuentas,
  leerConsultaPersonas,
} from "@/modules/identidad/application/esquemas";
import {
  puede,
  rolesQuePuedeGestionar,
  rolesQuePuedeRestablecer,
} from "@/modules/identidad/domain/permisos";
import { reposIdentidad } from "@/modules/identidad/infrastructure";
import { personalCache } from "@/modules/identidad/ui/personal-cache";
import { valor } from "@/shared/kernel/result";
import { cacheServidor, Hidratar } from "@/shared/query/servidor";
import { IconoPersonas } from "@/shared/ui/iconos";
import type { ParamsUrl } from "@/shared/ui/paginacion";
import { Encabezado, Esqueleto } from "../encabezado";
import {
  AccionesPersonal,
  PanelCupo,
  TablaCuentas,
  TablaPersonas,
  type PermisosPersonal,
} from "./vista-personal";

export const metadata: Metadata = { title: "Personal y cuentas" };

export default function PersonalPage({ searchParams }: PageProps<"/personal">) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-6">
          <Esqueleto alto="h-16" />
          <Esqueleto alto="h-24" />
          <Esqueleto alto="h-64" cargando="Cargando personal y cuentas…" />
        </div>
      }
    >
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenido({ searchParams }: { searchParams: Promise<ParamsUrl> }) {
  const params = await searchParams;
  // Cada tabla con su Zod y su prefijo en la URL (c… cuentas, p… personal), igual que el GET.
  const kc = leerConsultaCuentas(params);
  const kp = leerConsultaPersonas(params);
  // Acceso, resumen y las dos páginas a la vez (un viaje); cada lectura solo se usa si el permiso pasa.
  const acceso = exigirAccesoEnPagina({ accion: "leer", recurso: "cuentas" });
  const lector = reposIdentidad().then((r) => r.lector);
  const [actor, resumen, cuentas, personas] = await Promise.all([
    acceso,
    lector.then((l) => verResumenPersonal(acceso, null, l)),
    lector.then((l) => listarCuentas(acceso, null, kc, l)),
    lector.then((l) => listarPersonas(acceso, null, kp, l)),
  ]);
  const cache = cacheServidor();
  const r = valor(resumen);
  cache.setQueryData(personalCache.resumen(null).queryKey, r);
  cache.setQueryData(personalCache.cuentas(null, kc).queryKey, valor(cuentas));
  cache.setQueryData(personalCache.personas(null, kp).queryKey, valor(personas));
  const permisos: PermisosPersonal = {
    empresaId: null,
    actorId: actor.id,
    gestiona: puede(actor.rol, "crear", "cuentas"),
    rolesGestionables: rolesQuePuedeGestionar(actor.rol),
    cambiaRol: true,
    rolesRestablecibles: rolesQuePuedeRestablecer(actor.rol),
  };

  return (
    <Hidratar cache={cache}>
      <Encabezado
        icono={IconoPersonas}
        color="var(--mod-personas)"
        titulo="Personal y cuentas"
        descripcion={r.empresa.nombre}
        acciones={<AccionesPersonal permisos={permisos} />}
      />
      <PanelCupo empresaId={null} />
      <TablaCuentas inicial={kc} permisos={permisos} />
      <TablaPersonas inicial={kp} permisos={permisos} />
    </Hidratar>
  );
}
