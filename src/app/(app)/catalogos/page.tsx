import type { Metadata } from "next";
import { Suspense } from "react";
import { Cargando, VistaCatalogo } from "./vista-catalogo";

export const metadata: Metadata = { title: "Catálogos y Cargos" };

export default function CatalogosPage({
  searchParams,
}: PageProps<"/catalogos">) {
  return (
    <Suspense fallback={<Cargando texto="Cargando catálogos y cargos…" />}>
      <VistaCatalogo searchParams={searchParams} />
    </Suspense>
  );
}
