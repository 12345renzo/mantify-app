"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ponerEnUrl } from "../paginacion";

// Estado de una tabla servida por la base (filtros, búsqueda, orden y página) reflejado en la URL, así el
// enlace se puede compartir. Cada cambio pasa por el Zod de la tabla (`leer`): la consulta siempre es la
// misma forma que arma el servidor, y la llave de React Query coincide con la que hidrata la página.
export function useConsultaUrl<C extends { pagina: number }>(
  inicial: C,
  aParams: (c: C) => Record<string, string>,
  leer: (params: Record<string, string>) => C,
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
  useEffect(() => ponerEnUrl(aParams(consulta)), [consulta, aParams]);

  return { consulta, cambiar, cambiarLuego };
}
