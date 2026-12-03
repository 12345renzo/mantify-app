import type { Metadata } from "next";
import { Suspense } from "react";
import { Cargando, VistaCatalogo } from "./vista-catalogo";

export const metadata: Metadata = { title: "Catálogos" };

export default function CatalogosPage({
  searchParams,
}: PageProps<"/catalogos">) {
  return (
    <Suspense fallback={<Cargando texto="Cargando catálogos…" />}>
      <VistaCatalogo searchParams={searchParams} />
    </Suspense>
  );
}
