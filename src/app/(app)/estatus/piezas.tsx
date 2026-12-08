import type { Situacion } from "@/modules/estatus/application/repositorios";
import { ESTADOS, ETIQUETA_ESTADO, type Estado } from "@/modules/estatus/domain/estados";
import { porcentaje, type Resumen } from "@/modules/estatus/domain/indicadores";
import { tarjeta } from "@/shared/ui/estilos";
import { IconoActividad } from "@/shared/ui/iconos";

// Piezas de pantalla de Estatus con los colores de la app (ok / warn / bad / grace), no los del
// formato de origen (esos quedan en COLOR_ESTADO para el PDF y el Excel).

export const TONO_ESTADO: Record<Estado, { tono: string; clase: string }> = {
  OPERATIVO: { tono: "var(--ok)", clase: "bg-ok-soft text-ok" },
  STAND_BY: { tono: "var(--warn)", clase: "bg-warn-soft text-warn" },
  INOPERATIVO: { tono: "var(--bad)", clase: "bg-bad-soft text-bad" },
  CON_PARO: { tono: "var(--grace)", clase: "bg-grace-soft text-grace" },
};

export const pill = "inline-flex rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap";

export const chip = (activo: boolean) =>
  `min-h-11 rounded-full border px-3.5 text-sm font-semibold transition-colors sm:min-h-9 ${
    activo ? "border-primary bg-primary-soft text-fg" : "border-border text-muted hover:text-fg"
  }`;

export const th = "px-4 py-3 text-[10px] font-semibold tracking-[0.13em] text-muted uppercase";
export const td = "px-4 py-2.5";

export function EtiquetaSituacion({ situacion }: { situacion: Situacion }) {
  return situacion === "CERRADO" ? (
    <span className={`${pill} bg-ok-soft text-ok`}>Cerrado</span>
  ) : (
    <span className={`${pill} bg-warn-soft text-warn`}>Borrador</span>
  );
}

export function PildoraEstado({ estado }: { estado: Estado }) {
  return <span className={`${pill} ${TONO_ESTADO[estado].clase}`}>{ETIQUETA_ESTADO[estado]}</span>;
}

// Punto de color de una categoría (el catálogo no tiene color: uno fijo por su orden en el reporte).
const PALETA = [
  "var(--mod-equipos)",
  "var(--mod-catalogos)",
  "var(--mod-personas)",
  "var(--mod-intervenciones)",
  "var(--mod-engrase)",
  "var(--mod-preventivos)",
  "var(--mod-mantenimiento)",
  "var(--mod-neumaticos)",
  "var(--mod-reportes)",
  "var(--mod-plataforma)",
];
export const colorCategoria = (indice: number) => PALETA[indice % PALETA.length];

const CANTIDAD: Record<Estado, keyof Resumen> = {
  OPERATIVO: "operativos",
  STAND_BY: "standBy",
  INOPERATIVO: "inoperativos",
  CON_PARO: "conParo",
};

// Barra de reparto por estado con su leyenda (mismo dibujo que el resumen del Panel).
export function BarraEstados({
  conteo,
  total,
  alto = "h-2.5",
}: {
  conteo: Record<Estado, number>;
  total: number;
  alto?: string;
}) {
  return (
    <div
      className={`flex ${alto} overflow-hidden rounded-full bg-surface-2 ring-1 ring-border/60 ring-inset`}
      aria-hidden="true"
    >
      {total > 0 &&
        ESTADOS.map((e) =>
          conteo[e] === 0 ? null : (
            <span
              key={e}
              className="h-full first:rounded-l-full last:rounded-r-full"
              style={{ width: `${(conteo[e] / total) * 100}%`, backgroundColor: TONO_ESTADO[e].tono }}
            />
          ),
        )}
    </div>
  );
}

const conteoDe = (r: Resumen) =>
  Object.fromEntries(ESTADOS.map((e) => [e, r[CANTIDAD[e]]])) as Record<Estado, number>;

// Indicadores del día: disponibilidad y reparto arriba; una tarjeta por estado. Se recalculan al instante.
export function Indicadores({ resumen }: { resumen: Resumen }) {
  return (
    <div className="flex flex-col gap-3 lg:gap-4">
      <section className={`${tarjeta} relative overflow-hidden`} aria-label="Resumen del día">
        <div className="relative flex flex-wrap items-center gap-x-8 gap-y-5 p-5 sm:p-6">
          <div className="min-w-[10rem]">
            <p className="flex items-center gap-2 text-[9.5px] font-semibold tracking-[0.16em] text-muted uppercase">
              <IconoActividad width={13} height={13} className="text-primary" />
              Disponibilidad
            </p>
            <p className="cifra mt-2 text-[3rem] leading-none font-semibold tabular-nums">
              {resumen.disponibilidad.toFixed(1)}%
            </p>
            <p className="mt-1.5 text-xs text-muted">
              {resumen.total} equipos · {resumen.horas.toFixed(1)} h inoperativas
            </p>
          </div>
          <span className="hidden h-14 w-px bg-border sm:block" aria-hidden="true" />
          <div className="min-w-[14rem] flex-1">
            <p className="text-[9.5px] font-semibold tracking-[0.16em] text-muted uppercase">
              Reparto por estado
            </p>
            <div className="mt-3">
              <BarraEstados conteo={conteoDe(resumen)} total={resumen.total} />
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {ESTADOS.map((e) => {
          const n = resumen[CANTIDAD[e]];
          const pct = porcentaje(n, resumen.total);
          return (
            <div key={e} className={`${tarjeta} p-4`}>
              <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.06em] text-muted uppercase">
                <span className="size-1.5 rounded-full" style={{ backgroundColor: TONO_ESTADO[e].tono }} aria-hidden="true" />
                {ETIQUETA_ESTADO[e]}
              </p>
              <p className="cifra mt-2.5 text-[2.25rem] leading-none font-semibold tabular-nums">{n}</p>
              <div className="mt-3 flex items-center gap-2">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                  <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: TONO_ESTADO[e].tono }} />
                </div>
                <span className="font-mono text-[9.5px] text-muted/70 tabular-nums">{pct.toFixed(1)}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
