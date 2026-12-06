import "server-only";
import {
  defaultShouldDehydrateQuery,
  dehydrate,
  HydrationBoundary,
  QueryClient,
} from "@tanstack/react-query";
import type { ReactNode } from "react";

// Caché de React Query armada en el servidor para una parte de la página (uno por render: nunca
// se comparte entre usuarios). Lo ya leído entra con setQueryData; lo secundario puede ir pendiente
// (prefetchQuery sin await) y llega por streaming al navegador.
export function cacheServidor() {
  return new QueryClient({
    defaultOptions: {
      dehydrate: {
        shouldDehydrateQuery: (q) =>
          defaultShouldDehydrateQuery(q) || q.state.status === "pending",
      },
    },
  });
}

// Pasa esa caché al navegador. Debe ir dentro de un <Suspense> (dehydrate lee la hora; con cacheComponents
// fuera de un límite rompe el prerender).
export function Hidratar({
  cache,
  children,
}: {
  cache: QueryClient;
  children: ReactNode;
}) {
  return (
    <HydrationBoundary state={dehydrate(cache)}>{children}</HydrationBoundary>
  );
}
