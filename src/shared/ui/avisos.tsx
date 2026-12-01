"use client";

import { useEffect, useState } from "react";
import { IconoCerrar, IconoCheckCirculo } from "./iconos";

// Avisos flotantes de éxito («Intervención ST-000123 creada correctamente.»). Los errores no van
// aquí: se quedan dentro del modal, junto al formulario.
type Aviso = { id: number; texto: string };
let mostrar: ((a: Aviso) => void) | null = null;
let siguiente = 0;

export function avisar(texto: string) {
  mostrar?.({ id: ++siguiente, texto });
}

const DURACION = 5000;

// Va una sola vez, en el layout de la app.
export function Avisos() {
  const [lista, setLista] = useState<Aviso[]>([]);
  const quitar = (id: number) => setLista((l) => l.filter((x) => x.id !== id));

  useEffect(() => {
    mostrar = (a) => {
      setLista((l) => [...l, a]);
      setTimeout(() => quitar(a.id), DURACION);
    };
    return () => {
      mostrar = null;
    };
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:items-end"
    >
      {lista.map((a) => (
        <div
          key={a.id}
          className="animar-aparecer pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-xl border border-ok/30 bg-surface px-4 py-3 text-sm text-fg shadow-[var(--shadow-pop)]"
        >
          <IconoCheckCirculo
            width={18}
            height={18}
            className="shrink-0 text-ok"
            aria-hidden="true"
          />
          <span className="min-w-0 flex-1">{a.texto}</span>
          <button
            type="button"
            onClick={() => quitar(a.id)}
            aria-label="Cerrar aviso"
            className="grid size-6 shrink-0 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-fg"
          >
            <IconoCerrar width={14} height={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
