"use client";

import { useRouter } from "next/navigation";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useActionState, useState } from "react";
import { avisar } from "./avisos";
import { boton } from "./estilos";

type Estado = { error?: string; exito?: string; ir?: string; aviso?: boolean };

export function useModal() {
  const [abierto, setAbierto] = useState(false);
  // Cambiar la key al abrir deja el formulario limpio cada vez.
  const [vez, setVez] = useState(0);
  return {
    abierto,
    vez,
    abrir: () => {
      setVez((n) => n + 1);
      setAbierto(true);
    },
    cerrar: () => setAbierto(false),
  };
}

// Server action que cierra el modal cuando sale bien.
// `refrescar`: la acción no llama a refresh() en el servidor (eso hace esperar al modal hasta que se
// vuelve a armar toda la página); el modal se cierra al guardar y la página se actualiza por detrás.
// `invalidar`: llaves de React Query que la escritura deja viejas; se vuelven a pedir por detrás, sin
// re-pintar la página (para pantallas que leen con useSuspenseQuery).
export function useAccionModal<E extends Estado>(
  accion: (previo: E, fd: FormData) => Promise<E>,
  onListo: () => void,
  refrescar = false,
  invalidar: readonly QueryKey[] = [],
) {
  const router = useRouter();
  const cache = useQueryClient();
  return useActionState<E, FormData>(async (previo, fd) => {
    const r = await accion(previo, fd);
    if (r.exito) {
      onListo();
      if (r.aviso) avisar(r.exito);
      // Fuera de la transición de la action: dentro, React esperaba a que terminaran los GET para cerrar
      // el modal (medido: +0,4 s).
      setTimeout(() => {
        for (const queryKey of invalidar) void cache.invalidateQueries({ queryKey });
      });
      if (r.ir) router.push(r.ir);
      else if (refrescar) router.refresh();
    }
    return r;
  }, {} as Awaited<E>);
}

export function PieFormulario({
  estado,
  pendiente,
  texto,
  peligro,
  onCerrar,
}: {
  estado: Estado;
  pendiente: boolean;
  texto: string;
  peligro?: boolean;
  onCerrar: () => void;
}) {
  return (
    <div className="sticky bottom-0 z-[1] flex flex-wrap items-center justify-end gap-3 border-t border-border bg-surface px-6 py-4">
      {estado.error && (
        <p className="mr-auto text-sm text-bad" aria-live="polite">
          {estado.error}
        </p>
      )}
      <button type="button" onClick={onCerrar} className={boton.secundario}>
        Cancelar
      </button>
      <button
        type="submit"
        disabled={pendiente}
        className={peligro ? boton.peligro : boton.primario}
      >
        {pendiente ? "Guardando…" : texto}
      </button>
    </div>
  );
}
