import Link from "next/link";
import type { EquipoFila } from "@/modules/equipos/application/repositorios";
import {
  ESTADOS_MOVILIZACION,
  ESTADOS_OPERATIVOS,
  esActivo,
} from "@/modules/equipos/domain/equipo";
import { COLOR_ESTADO, formatoHorometro } from "@/modules/equipos/ui/formato";
import { columnasDe } from "@/shared/ui/tabla/tabla-datos";

const pildora = "inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap";

// Los tres estados del equipo: operativo (¿funciona?), movilización (¿está en la flota?) y el final.
export function Operativo({ e }: { e: EquipoFila }) {
  return (
    <span className={`${pildora} ${COLOR_ESTADO[e.estadoOperativo]}`}>
      {ESTADOS_OPERATIVOS[e.estadoOperativo]}
    </span>
  );
}
export function Movilizacion({ e }: { e: EquipoFila }) {
  return (
    <span className={`${pildora} bg-surface-2 text-muted`}>
      {ESTADOS_MOVILIZACION[e.estadoMovilizacion]}
    </span>
  );
}
export function Final({ e }: { e: EquipoFila }) {
  return esActivo(e) ? (
    <span className={`${pildora} bg-ok-soft text-ok`}>Activo</span>
  ) : (
    <span className={`${pildora} bg-bad-soft text-bad`}>Inactivo</span>
  );
}

const marcaModelo = (e: EquipoFila) => [e.marca, e.modelo].filter(Boolean).join(" ");
const horometro = (e: EquipoFila) => formatoHorometro(e.horometroActual, e.tipoMedidor);

// Los id de las columnas que ordenan son los de ORDENES_EQUIPO (la base ordena por ellos).
const c = columnasDe<EquipoFila>();
export const COLUMNAS_EQUIPOS = c.columns([
  c.accessor("codigo", {
    id: "codigo",
    header: "Código",
    cell: ({ row }) => (
      <Link
        href={`/equipos/${row.original.id}`}
        className="font-mono font-semibold whitespace-nowrap hover:text-primary"
      >
        {row.original.codigo}
      </Link>
    ),
  }),
  c.accessor("categoria", { header: "Categoría", enableSorting: false }),
  c.display({
    id: "marcaModelo",
    header: "Marca / modelo",
    cell: ({ row }) => (
      <span className="text-muted">{marcaModelo(row.original) || "—"}</span>
    ),
  }),
  c.accessor("ubicacion", {
    header: "Ubicación",
    enableSorting: false,
    cell: ({ row }) => <span className="text-muted">{row.original.ubicacion ?? "—"}</span>,
  }),
  c.accessor("horometroActual", {
    id: "horometro",
    header: "Horómetro",
    sortDescFirst: true,
    cell: ({ row }) => (
      <span className="font-mono text-[12px] tabular-nums">{horometro(row.original)}</span>
    ),
  }),
  c.accessor("estadoOperativo", {
    id: "estado",
    header: "Estado operativo",
    cell: ({ row }) => <Operativo e={row.original} />,
  }),
  c.display({
    id: "movilizacion",
    header: "Movilización",
    cell: ({ row }) => <Movilizacion e={row.original} />,
  }),
  c.display({
    id: "final",
    header: "Estado final",
    cell: ({ row }) => <Final e={row.original} />,
  }),
]);

// Celular: una tarjeta por equipo (la tabla de 8 columnas no cabe).
export function TarjetaEquipo({ e }: { e: EquipoFila }) {
  return (
    <Link
      href={`/equipos/${e.id}`}
      className="block px-5 py-4 transition-colors active:bg-surface-2/60"
    >
      <span className="flex items-center justify-between gap-3">
        <span className="font-mono font-semibold">{e.codigo}</span>
        <Final e={e} />
      </span>
      <span className="mt-1 block truncate text-sm">
        {e.categoria}
        {marcaModelo(e) && <span className="text-muted">{` · ${marcaModelo(e)}`}</span>}
      </span>
      <span className="mt-1 flex items-center justify-between gap-3 text-xs text-muted">
        <span className="truncate">{e.ubicacion ?? "Sin ubicación"}</span>
        <span className="shrink-0 font-mono tabular-nums">{horometro(e)}</span>
      </span>
      <span className="mt-2 flex flex-wrap gap-1.5">
        <Operativo e={e} />
        <Movilizacion e={e} />
      </span>
    </Link>
  );
}
