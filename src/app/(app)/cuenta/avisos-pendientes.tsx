"use client";

import { useRouter } from "next/navigation";
import { useState, type ComponentType, type SVGProps } from "react";
import type { MiFicha } from "@/modules/identidad/application/consultas";
import type { Pendiente } from "@/modules/identidad/domain/codigos-operaciones";
import { IconoCandado, IconoCatalogo, IconoFirma, IconoReloj } from "@/shared/ui/iconos";
import { PanelFirma } from "../trabajos/modal-firma";
import { ModalClave } from "./formulario-clave";
import { ModalCodigos } from "./modal-codigos";

const AVISO: Record<
  Pendiente,
  { texto: string; boton: string; icono: ComponentType<SVGProps<SVGSVGElement>> }
> = {
  clave: {
    texto: "Por seguridad, cambia la contraseña que te asignaron por una que solo tú conozcas.",
    boton: "Cambiar ahora",
    icono: IconoCandado,
  },
  firma: {
    texto: "Carga tu firma: se copia en cada cierre y validación que hagas.",
    boton: "Cargar firma",
    icono: IconoFirma,
  },
  codigos: {
    texto:
      "Ingresa los códigos de operaciones de tu empresa. Sin ellos no se pueden crear registros de intervención.",
    boton: "Ingresar códigos",
    icono: IconoCatalogo,
  },
};

// Avisos de lo que falta (en todos los módulos). Cada uno se va cuando se completa, no antes.
// El modal sigue montado mientras esté abierto: al guardar, la página se vuelve a pintar sin ese aviso
// (cambiar la clave renueva las cookies) y sin esto el modal se iría antes de mostrar el éxito.
export function AvisosPendientes({
  pendientes,
  diasDemo,
  ficha,
}: {
  pendientes: Pendiente[];
  // Prueba gratis: días que le quedan (solo al planificador), o null.
  diasDemo: number | null;
  // Códigos actuales (solo si falta alguno).
  ficha: Promise<MiFicha | null> | null;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState<Pendiente | null>(null);
  if (pendientes.length === 0 && diasDemo === null && !abierto) return null;
  const cerrar = () => setAbierto(null);
  return (
    <>
      {diasDemo !== null && (
        <div
          className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-primary/25 border-l-[3px] border-l-primary bg-primary-soft px-4 py-3 text-sm"
          role="status"
        >
          <IconoReloj width={18} height={18} className="shrink-0 text-primary" />
          <p className="min-w-0 flex-1 text-fg">
            <strong>
              {diasDemo <= 0
                ? "Tu prueba gratis termina hoy."
                : `Tu prueba gratis termina en ${diasDemo} ${diasDemo === 1 ? "día" : "días"}.`}
            </strong>{" "}
            Para seguir sin perder lo que cargaste, pide a Mantify pasar al plan Estándar o Pro.
          </p>
        </div>
      )}
      {pendientes.length > 0 && (
        <div className="mb-6 flex flex-col gap-2" role="status">
          {pendientes.map((p) => {
            const a = AVISO[p];
            return (
              <div
                key={p}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-warn/30 border-l-[3px] border-l-warn bg-warn-soft px-4 py-3 text-sm"
              >
                <a.icono width={18} height={18} className="shrink-0 text-warn" />
                <p className="min-w-0 flex-1 text-fg">{a.texto}</p>
                <button
                  type="button"
                  onClick={() => setAbierto(p)}
                  className="min-h-11 rounded-md border border-warn/25 bg-surface/60 px-3 py-1.5 text-xs font-semibold text-warn transition-colors hover:bg-surface sm:min-h-0"
                >
                  {a.boton}
                </button>
              </div>
            );
          })}
        </div>
      )}
      <ModalClave abierto={abierto === "clave"} onCerrar={cerrar} />
      <PanelFirma
        abierto={abierto === "firma"}
        onCerrar={() => {
          cerrar();
          // El aviso de la firma se va recién con la página nueva.
          router.refresh();
        }}
      />
      {ficha && (
        <ModalCodigos abierto={abierto === "codigos"} onCerrar={cerrar} datos={ficha} />
      )}
    </>
  );
}
