"use client";

import Link, { useLinkStatus } from "next/link";
import { IconoCargando } from "./iconos";

export type OpcionFiltro = {
  texto: string;
  href: string;
  activo: boolean;
};

// Pestañas de filtro por estado (Todas / Activas / Inactivas), con el diseño de las de Equipos. Filtran en el
// servidor con la URL; mientras llega la página, la pestaña elegida muestra que está cargando.
export function FiltroEstado({
  etiqueta,
  opciones,
}: {
  etiqueta: string;
  opciones: OpcionFiltro[];
}) {
  return (
    <nav
      aria-label={etiqueta}
      className="inline-flex rounded-lg border border-border p-1"
    >
      {opciones.map((o) => (
        <Link
          key={o.texto}
          href={o.href}
          scroll={false}
          aria-current={o.activo ? "page" : undefined}
          className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            o.activo ? "bg-primary-soft text-fg" : "text-muted hover:text-fg"
          }`}
        >
          {o.texto}
          <Cargando />
        </Link>
      ))}
    </nav>
  );
}

function Cargando() {
  const { pending } = useLinkStatus();
  return pending ? (
    <IconoCargando
      width={12}
      height={12}
      className="animate-spin"
      aria-label="Cargando…"
    />
  ) : null;
}
