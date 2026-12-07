import { exigirSuperadminEnPagina } from "@/modules/acceso/infrastructure/sesion";
import {
  listarCuentas,
  verResumenPersonal,
} from "@/modules/identidad/application/consultas";
import { leerConsultaCuentas } from "@/modules/identidad/application/esquemas";
import {
  ROLES_EMPRESA,
  rolesQuePuedeRestablecer,
} from "@/modules/identidad/domain/permisos";
import { reposIdentidad } from "@/modules/identidad/infrastructure";
import { personalCache } from "@/modules/identidad/ui/personal-cache";
import { valor } from "@/shared/kernel/result";
import { cacheServidor, Hidratar } from "@/shared/query/servidor";
import {
  CrearCuentaEmpresa,
  TablaCuentas,
} from "../../personal/vista-personal";

// Cuentas de una empresa para el superadmin: la misma tabla de Personal (con su caché), con la empresa en
// la llave. Acceso, resumen y la primera página van a la vez.
export async function CuentasEmpresa({ empresaId }: { empresaId: string }) {
  const k = leerConsultaCuentas({});
  const acceso = exigirSuperadminEnPagina();
  const lector = reposIdentidad().then((r) => r.lector);
  const [actor, resumen, cuentas] = await Promise.all([
    acceso,
    lector.then((l) => verResumenPersonal(acceso, empresaId, l)),
    lector.then((l) => listarCuentas(acceso, empresaId, k, l)),
  ]);
  const cache = cacheServidor();
  cache.setQueryData(personalCache.resumen(empresaId).queryKey, valor(resumen));
  cache.setQueryData(personalCache.cuentas(empresaId, k).queryKey, valor(cuentas));
  return (
    <Hidratar cache={cache}>
      <div>
        <TablaCuentas
          inicial={k}
          titulo="Cuentas"
          texto="Accesos de la empresa."
          permisos={{
            empresaId,
            actorId: actor.id,
            gestiona: true,
            rolesGestionables: ROLES_EMPRESA,
            cambiaRol: false,
            rolesRestablecibles: rolesQuePuedeRestablecer(actor.rol),
          }}
        />
        <CrearCuentaEmpresa empresaId={empresaId} />
      </div>
    </Hidratar>
  );
}
