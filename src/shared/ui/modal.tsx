"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { IconoCerrar } from "./iconos";

// <dialog> nativo: atrapa el foco, cierra con Esc y bloquea el fondo sin librerías.
export function Modal({
  abierto,
  onCerrar,
  titulo,
  descripcion,
  ancho,
  confirmarSalida,
  children,
}: {
  abierto: boolean;
  onCerrar: () => void;
  titulo: string;
  descripcion?: string;
  // Formularios largos: en pantalla de PC la caja es más ancha (el contenido decide si usa dos columnas).
  ancho?: boolean;
  // Formularios largos: clic fuera o Esc preguntan antes de cerrar (no se pierde lo llenado).
  confirmarSalida?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Dónde empezó el clic. Safari (y otros) entregan el clic al elegir una opción de un <select>
  // con el <dialog> como destino: sin esto se tomaba como clic en el fondo y la elección se perdía.
  const inicio = useRef<EventTarget | null>(null);
  // Id propio: con un modal dentro de otro, cada uno anuncia su título.
  const idTitulo = useId();
  const salir = () => {
    if (
      !confirmarSalida ||
      window.confirm("¿Seguro que quieres salir? Se perderá lo que llenaste.")
    )
      onCerrar();
  };

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault();
        salir();
      }}
      // Clic en el fondo oscuro (fuera de la caja) cierra: solo si también empezó ahí.
      onPointerDown={(e) => {
        inicio.current = e.target;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && inicio.current === e.currentTarget)
          salir();
      }}
      className={`m-auto max-h-[90dvh] ${ancho ? "w-[min(calc(100%-1.5rem),44rem)] lg:w-[min(calc(100%-3rem),72rem)]" : "w-[min(calc(100%-1.5rem),44rem)]"} overflow-hidden rounded-[1.25rem] border border-border bg-surface p-0 text-left text-fg shadow-[var(--shadow-pop)] backdrop:bg-[#0c100d]/55 backdrop:backdrop-blur-[3px]`}
    >
      {abierto && (
        <div className="animar-aparecer flex max-h-[90dvh] flex-col">
          <div className="filete flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6 sm:py-5">
            <div className="min-w-0">
              <p className="mb-1 text-[10px] font-semibold tracking-[0.16em] text-muted uppercase">
                Mantify · formulario
              </p>
              <h2
                id={idTitulo}
                className="text-lg leading-tight font-semibold tracking-[-0.03em]"
              >
                {titulo}
              </h2>
              {descripcion && (
                <p className="mt-1 max-w-lg text-sm leading-relaxed text-muted">
                  {descripcion}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onCerrar}
              aria-label="Cerrar"
              className="grid size-9 shrink-0 place-items-center rounded-xl border border-transparent text-muted transition-colors hover:border-border hover:bg-surface-2 hover:text-fg"
            >
              <IconoCerrar width={18} height={18} />
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain">
            {children}
          </div>
        </div>
      )}
    </dialog>
  );
}
