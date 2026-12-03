import type { Metadata } from "next";
import { Suspense } from "react";
import { Cargando, VistaCatalogo } from "../catalogos/vista-catalogo";

export const metadata: Metadata = { title: "Cargos" };

// Cargos del personal: módulo aparte de Catálogos. El planificador lo edita; el gerente solo lo consulta.
export default function CargosPage({ searchParams }: PageProps<"/cargos">) {
  return (
    <Suspense fallback={<Cargando texto="Cargando cargos…" />}>
      <VistaCatalogo
        searchParams={searchParams}
        fijo={{
          catalogo: "cargos",
          titulo: "Cargos",
          descripcion:
            "Cargos del personal de tu empresa. Cada persona tiene uno y sale en sus firmas.",
          // Los mismos roles que lo ven en el menú (navegacion.ts).
          roles: ["PLANIFICADOR", "GERENTE"],
        }}
      />
    </Suspense>
  );
}
