"use client";

import { Suspense, use } from "react";
import type { MiFicha } from "@/modules/identidad/application/consultas";
import { micro } from "@/shared/ui/estilos";
import { Modal } from "@/shared/ui/modal";

const VINCULO: Record<string, string> = {
  PROPIO: "Propio",
  CONTRATISTA: "Contratista",
};

// «Ver perfil» (todos) y «Ver empresa» (solo planificador). Solo lectura: editar personas es del
// planificador en Personal; editar la empresa, del superadmin.
// Los datos los pide el layout al cargar (no una server action al abrir: esas van en fila y
// esperarían a la de la firma).
export function ModalFicha({
  que,
  onCerrar,
  email,
  rol,
  datos,
}: {
  que: "perfil" | "empresa" | null;
  onCerrar: () => void;
  email: string;
  rol: string;
  datos: Promise<MiFicha | null>;
}) {
  return (
    <Modal
      abierto={que !== null}
      onCerrar={onCerrar}
      titulo={que === "empresa" ? "Mi empresa" : "Mi perfil"}
      descripcion={
        que === "empresa"
          ? "Datos de la empresa. Para cambiarlos, escribe al administrador de Mantify."
          : "Tus datos registrados. Los cambia el planificador desde Personal."
      }
    >
      <div className="p-5 sm:p-6">
        {que && (
          <Suspense
            fallback={
              <p className="py-6 text-center text-sm text-muted" role="status">
                Cargando…
              </p>
            }
          >
            <Ficha que={que} email={email} rol={rol} datos={datos} />
          </Suspense>
        )}
      </div>
    </Modal>
  );
}

function Ficha({
  que,
  email,
  rol,
  datos,
}: {
  que: "perfil" | "empresa";
  email: string;
  rol: string;
  datos: Promise<MiFicha | null>;
}) {
  const ficha = use(datos);
  if (!ficha) {
    return (
      <p
        className="rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad"
        role="alert"
      >
        No se pudieron cargar los datos. Recarga la página e inténtalo de nuevo.
      </p>
    );
  }
  const p = ficha.persona;
  const e = ficha.empresa;
  const filas: [string, string | null | undefined][] =
    que === "empresa"
      ? [
          ["Nombre comercial", e?.nombre],
          ["Razón social", e?.razonSocial],
          ["RUC", e?.ruc],
          ["Correo de contacto", e?.correoContacto],
          ["Plan", e?.plan],
          ["Zona horaria", e?.zonaHoraria],
          ["Estado", e && (e.activa ? "Activa" : "Inactiva")],
        ]
      : [
          ["Nombres", p?.nombres],
          ["Apellidos", p?.apellidos],
          [
            "Documento",
            p?.tipoDocumento && `${p.tipoDocumento} ${p.numeroDocumento ?? ""}`,
          ],
          ["Cargo", p?.cargo],
          ["Teléfono", p?.telefono],
          [
            "Vínculo",
            p?.tipoVinculo && (VINCULO[p.tipoVinculo] ?? p.tipoVinculo),
          ],
          ["Estado", p && (p.activa ? "Activa" : "De baja")],
          ["Correo de acceso", email],
          ["Rol", rol],
        ];
  const vacio = que === "empresa" ? !e : !p;

  return (
    <>
      {vacio && (
        <p className="mb-3 text-sm text-muted">
          {que === "empresa"
            ? "No hay datos de empresa."
            : "Tu cuenta no tiene una persona asociada."}
        </p>
      )}
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {filas
          .filter(([, v]) => !vacio || v)
          .map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className={micro}>{k}</dt>
              <dd className="mt-0.5 truncate text-sm" title={v ?? undefined}>
                {v || "—"}
              </dd>
            </div>
          ))}
      </dl>
    </>
  );
}
