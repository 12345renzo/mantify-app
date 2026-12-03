"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { boton } from "./estilos";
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
  // Formularios: si ya se escribió algo, clic fuera o Esc preguntan antes de cerrar (no se pierde lo
  // llenado por un clic de casualidad). «Cancelar» y la X cierran sin preguntar.
  confirmarSalida?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // Dónde empezó el clic. Safari (y otros) entregan el clic al elegir una opción de un <select>
  // con el <dialog> como destino: sin esto se tomaba como clic en el fondo y la elección se perdía.
  const inicio = useRef<EventTarget | null>(null);
  // Id propio: con un modal dentro de otro, cada uno anuncia su título.
  const idTitulo = useId();
  // ¿Se escribió o eligió algo desde que se abrió? Sin cambios, cerrar no pierde nada: no se pregunta.
  const sucio = useRef(false);
  const [preguntando, setPreguntando] = useState(false);
  const salir = () => {
    if (confirmarSalida && sucio.current) setPreguntando(true);
    else onCerrar();
  };

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (abierto && !d.open) {
      sucio.current = false;
      d.showModal();
    }
    if (!abierto && d.open) d.close();
  }, [abierto]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={idTitulo}
      onCancel={(e) => {
        e.preventDefault();
        // Esc con la pregunta abierta: vuelve al formulario.
        if (preguntando) setPreguntando(false);
        else salir();
      }}
      onInput={() => {
        sucio.current = true;
      }}
      onChange={() => {
        sucio.current = true;
      }}
      // Clic en el fondo oscuro (fuera de la caja) cierra: solo si también empezó ahí.
      onPointerDown={(e) => {
        inicio.current = e.target;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && inicio.current === e.currentTarget)
          salir();
      }}
      // Los formularios anchos (F-40) ocupan toda la pantalla en el celular. Sin desenfoque del fondo en el
      // celular: en Safari de iOS el backdrop-filter del <dialog> deja los <select> nativos sin poder elegir.
      className={`m-auto max-h-[90dvh] ${ancho ? "w-[min(calc(100%-1.5rem),44rem)] max-sm:m-0 max-sm:h-dvh max-sm:max-h-dvh max-sm:w-full max-sm:max-w-full max-sm:rounded-none max-sm:border-0 lg:w-[min(calc(100%-3rem),72rem)]" : "w-[min(calc(100%-1.5rem),44rem)]"} overflow-hidden rounded-[1.25rem] border border-border bg-surface p-0 text-left text-fg shadow-[var(--shadow-pop)] backdrop:bg-[#0c100d]/55 sm:backdrop:backdrop-blur-[3px]`}
    >
      {abierto && (
        <div
          className={`animar-aparecer relative flex max-h-[90dvh] flex-col ${ancho ? "max-sm:h-dvh max-sm:max-h-dvh" : ""}`}
        >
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
          {preguntando && (
            <ConfirmarSalida
              onSeguir={() => setPreguntando(false)}
              onSalir={() => {
                setPreguntando(false);
                onCerrar();
              }}
            />
          )}
        </div>
      )}
    </dialog>
  );
}

// La pregunta de salida, con el estilo del sistema y dentro del mismo <dialog> (encima del formulario).
function ConfirmarSalida({
  onSeguir,
  onSalir,
}: {
  onSeguir: () => void;
  onSalir: () => void;
}) {
  const id = useId();
  return (
    <div
      className="absolute inset-0 z-10 grid place-items-center bg-[#0c100d]/45 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onSeguir();
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        aria-describedby={`${id}-d`}
        className="animar-aparecer w-full max-w-sm rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-pop)]"
      >
        <h3 id={`${id}-t`} className="text-base font-semibold tracking-[-0.02em]">
          ¿Salir sin guardar?
        </h3>
        <p id={`${id}-d`} className="mt-1.5 text-sm leading-relaxed text-muted">
          Se perderá lo que llenaste en este formulario.
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onSalir} className={boton.secundario}>
            Salir sin guardar
          </button>
          <button
            type="button"
            onClick={onSeguir}
            className={boton.primario}
            autoFocus
          >
            Seguir llenando
          </button>
        </div>
      </div>
    </div>
  );
}
