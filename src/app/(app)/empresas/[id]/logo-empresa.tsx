"use client";

import { Suspense, use } from "react";

// Logo que sale en el encabezado del PDF de intervenciones. Se sube o cambia en «Editar».
// La URL llega como promesa desde el servidor: la página no la espera.
export function LogoEmpresa({ url }: { url: Promise<string | null> }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-28 items-center justify-center overflow-hidden rounded-lg border border-border bg-white p-2">
        <Suspense fallback={<span className="text-sm text-muted">Cargando logo…</span>}>
          <Vista url={url} />
        </Suspense>
      </div>
      <p className="text-xs text-muted">Para subirlo o cambiarlo, usa «Editar».</p>
    </div>
  );
}

function Vista({ url }: { url: Promise<string | null> }) {
  const u = use(url);
  return u ? (
    // eslint-disable-next-line @next/next/no-img-element -- URL firmada de vida corta
    <img src={u} alt="Logo de la empresa" className="h-full w-full object-contain" />
  ) : (
    <span className="text-sm text-muted">Sin logo: el PDF muestra el nombre.</span>
  );
}
