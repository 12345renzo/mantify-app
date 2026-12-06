"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ErrorHttp } from "./leer-json";

// Lo hidratado desde el servidor sirve 30 s sin volver a pedirlo; pasado eso se muestra igual y se
// refresca por detrás. Un 4xx (sin permiso, no existe) no se reintenta: repetirlo no lo arregla.
function crearCliente() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (fallos, error) =>
          fallos < 1 && !(error instanceof ErrorHttp && error.estado < 500),
      },
    },
  });
}

let delNavegador: QueryClient | undefined;

// En el servidor, uno por render (nunca compartir datos entre usuarios); en el navegador, uno solo.
function cliente() {
  if (typeof window === "undefined") return crearCliente();
  delNavegador ??= crearCliente();
  return delNavegador;
}

export function QueryProvider({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={cliente()}>{children}</QueryClientProvider>;
}
