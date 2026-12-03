"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useState, useTransition } from "react";
import { IconoCargando } from "./iconos";

// Filtros que van al servidor por la URL (?modo=…, chips, búsqueda, paginación): mientras llega la página
// nueva, avisa «Cargando …» y atenúa lo marcado con data-resultados. Toma los clics en enlaces que empiezan
// con «?» y el envío de los <form role="search">; el resto (detalle, descargas, modales) sigue igual.
// Con varias listas en la página, cada bloque dice qué carga con data-cargando («Cargando cuentas…»).
export function CargaFiltros({ texto, children }: { texto: string; children: ReactNode }) {
  const router = useRouter();
  const [cargando, iniciar] = useTransition();
  const [aviso, setAviso] = useState(texto);
  const ir = (href: string, desde: Element) => {
    setAviso(desde.closest<HTMLElement>("[data-cargando]")?.dataset.cargando ?? texto);
    iniciar(() => router.push(href, { scroll: false }));
  };
  return (
    <div
      aria-busy={cargando}
      className={cargando ? "[&_[data-resultados]]:pointer-events-none [&_[data-resultados]]:opacity-50 [&_[data-resultados]]:transition-opacity" : ""}
      onClickCapture={(e) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const a = (e.target as Element).closest("a");
        const href = a?.getAttribute("href");
        if (!a || !href?.startsWith("?") || a.target || a.hasAttribute("download")) return;
        e.preventDefault();
        ir(href, a);
      }}
      onSubmitCapture={(e) => {
        const f = e.target as HTMLFormElement;
        if (f.getAttribute("role") !== "search") return;
        e.preventDefault();
        const qs = new URLSearchParams();
        for (const [k, v] of new FormData(f)) if (typeof v === "string" && v) qs.set(k, v);
        ir(`?${qs.toString()}`, f);
      }}
    >
      {cargando && <PildoraCarga texto={aviso} />}
      {children}
    </div>
  );
}

// La píldora «Cargando …» abajo al centro. Sola, para filtros que no navegan pero tardan en pintar (Equipos).
export function PildoraCarga({ texto }: { texto: string }) {
  return (
    <p
      role="status"
      className="fixed bottom-4 left-1/2 z-40 inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-border bg-surface px-4 py-2 text-sm font-medium shadow-[var(--shadow-pop)]"
    >
      <IconoCargando width={16} height={16} className="animate-spin text-primary" aria-hidden />
      {texto}
    </p>
  );
}
