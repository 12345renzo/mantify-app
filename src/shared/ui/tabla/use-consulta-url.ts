"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Estado de una tabla servida por la base (filtros, búsqueda, orden y página) reflejado en la URL, así el
// enlace se puede compartir. Cada cambio pasa por el Zod de la tabla (`leer`): la consulta siempre es la
// misma forma que arma el servidor, y la llave de React Query coincide con la que hidrata la página.
// `claves`: los parámetros de la URL que son de esta tabla; los demás (otra tabla en la misma página) no
// se tocan.
export function useConsultaUrl<C extends { pagina: number }>(
  inicial: C,
  aParams: (c: C) => Record<string, string>,
  leer: (params: Record<string, string>) => C,
  claves: readonly string[],
) {
  const [consulta, setConsulta] = useState(inicial);
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Cambiar un filtro vuelve a la página 1; para paginar se pasa `pagina`. Una búsqueda aún en espera
  // no se cancela: se aplica después, sobre lo que haya.
  const cambiar = useCallback(
    (cambio: Partial<C>) =>
      setConsulta((c) => leer(aParams({ ...c, pagina: 1, ...cambio }))),
    [aParams, leer],
  );

  // Para la búsqueda: el cuadro responde al instante y la consulta sale cuando se deja de escribir.
  const cambiarLuego = useCallback(
    (cambio: Partial<C>, ms = 300) => {
      clearTimeout(espera.current);
      espera.current = setTimeout(() => cambiar(cambio), ms);
    },
    [cambiar],
  );

  useEffect(() => () => clearTimeout(espera.current), []);
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    for (const k of claves) qs.delete(k);
    for (const [k, v] of Object.entries(aParams(consulta))) qs.set(k, v);
    const s = qs.toString();
    window.history.replaceState(null, "", s ? `?${s}` : window.location.pathname);
  }, [consulta, aParams, claves]);

  return { consulta, cambiar, cambiarLuego };
}
