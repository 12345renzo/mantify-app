"use client";

import { useRouter } from "next/navigation";
import {
  startTransition,
  useActionState,
  useState,
  type FormEvent,
} from "react";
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
export function useAccionModal<E extends Estado>(
  accion: (previo: E, fd: FormData) => Promise<E>,
  onListo: () => void,
  refrescar = false,
) {
  const router = useRouter();
  return useActionState<E, FormData>(async (previo, fd) => {
    const r = await accion(previo, fd);
    if (r.exito) {
      onListo();
      if (r.aviso) avisar(r.exito);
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
    <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border px-6 py-4">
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

// React 19 reinicia un <form action> tras cada respuesta: un <select> vuelve a «Elige…» y el
// reintento sale vacío. Con onSubmit={sinReinicio(enviar)} el formulario conserva lo elegido.
export function sinReinicio(enviar: (fd: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(
      e.currentTarget,
      (e.nativeEvent as SubmitEvent).submitter,
    );
    startTransition(() => enviar(fd));
  };
}
