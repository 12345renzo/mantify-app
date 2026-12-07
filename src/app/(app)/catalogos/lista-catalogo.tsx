"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo, type ComponentType, type SVGProps } from "react";
import {
  CLAVES_CONSULTA_CATALOGO,
  consultaCatalogoAParams,
  leerConsultaCatalogo,
  type ConsultaCatalogo,
} from "@/modules/catalogos/application/esquemas";
import type {
  Elemento,
  OpcionCategoria,
} from "@/modules/catalogos/application/repositorios";
import {
  CATALOGOS,
  GRUPOS_CATALOGO,
  type Campo,
  type CodigoCatalogo,
  type Valores,
} from "@/modules/catalogos/domain/catalogos";
import { catalogosCache } from "@/modules/catalogos/ui/catalogos-cache";
import { campo, tarjeta } from "@/shared/ui/estilos";
import {
  IconoCargo,
  IconoEquipo,
  IconoGota,
  IconoLlave,
  IconoNeumatico,
} from "@/shared/ui/iconos";
import {
  columnasDe,
  TablaDatos,
  useTablaManual,
} from "@/shared/ui/tabla/tabla-datos";
import { Buscador } from "@/shared/ui/tabla/filtros-tabla";
import { PestanasFiltro } from "@/shared/ui/tabla/pestanas-filtro";
import { useConsultaUrl } from "@/shared/ui/tabla/use-consulta-url";
import { BotonActivo, ModalElemento } from "./modales-catalogo";

type Icono = ComponentType<SVGProps<SVGSVGElement>>;

// Ícono y color de cada grupo: el del módulo que usa esos catálogos.
const ESTILO_GRUPO: Record<string, { icono: Icono; color: string }> = {
  Flota: { icono: IconoEquipo, color: "var(--mod-equipos)" },
  Mantenimiento: { icono: IconoLlave, color: "var(--mod-mantenimiento)" },
  Engrase: { icono: IconoGota, color: "var(--mod-engrase)" },
  Neumáticos: { icono: IconoNeumatico, color: "var(--mod-neumaticos)" },
  Personal: { icono: IconoCargo, color: "var(--mod-personas)" },
};
const estiloDe = (c: CodigoCatalogo) => {
  const g = GRUPOS_CATALOGO.find((x) => (x.catalogos as readonly string[]).includes(c))!;
  return { grupo: g.titulo, ...ESTILO_GRUPO[g.titulo] };
};

const ESTADOS = [
  ["todos", "Todos"],
  ["activos", "Activos"],
  ["inactivos", "Inactivos"],
] as const;

// Función estable para el hook de la URL.
const leerCatalogos = (p: Record<string, string>) => leerConsultaCatalogo(p);

function mostrar(c: Campo, v: Valores, categorias: OpcionCategoria[]): string {
  const x = v[c.clave];
  if (c.tipo === "categoria") {
    return x ? (categorias.find((k) => k.id === String(x))?.nombre ?? "—") : "Todas";
  }
  if (x === null || x === undefined || x === "") return "—";
  if (typeof x === "boolean") return x ? "Sí" : "No";
  if (c.tipo === "opciones") return c.opciones[String(x)] ?? String(x);
  return String(x);
}

function Estado({ activo }: { activo: boolean }) {
  return activo ? (
    <span className="inline-block rounded-full bg-ok-soft px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-ok">
      Activo
    </span>
  ) : (
    <span className="inline-block rounded-full bg-bad-soft px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-bad">
      Inactivo
    </span>
  );
}

const col = columnasDe<Elemento>();

// Columnas del catálogo desde su definición: el campo principal primero (ordena), luego el resto.
function columnasCatalogo(
  c: CodigoCatalogo,
  gestiona: boolean,
  categorias: OpcionCategoria[],
) {
  const def = CATALOGOS[c];
  const principal = def.campos.find((x) => x.clave === def.principal)!;
  const resto = def.campos.filter((x) => x.clave !== def.principal);
  return col.columns([
    col.accessor((e) => String(e.valores[def.principal] ?? ""), {
      id: "principal",
      header: principal.etiqueta,
      cell: ({ row }) => (
        <span className="font-medium">
          {mostrar(principal, row.original.valores, categorias)}
        </span>
      ),
    }),
    ...resto.map((campoDef) =>
      col.display({
        id: campoDef.clave,
        header: campoDef.etiqueta,
        cell: ({ row }) => (
          <span
            className={`text-muted ${campoDef.tipo === "texto" && campoDef.largo ? "font-mono text-[11px] whitespace-pre-line" : ""}`}
          >
            {mostrar(campoDef, row.original.valores, categorias)}
          </span>
        ),
      }),
    ),
    col.display({
      id: "estado",
      header: "Estado",
      cell: ({ row }) => <Estado activo={row.original.activo} />,
    }),
    ...(gestiona
      ? [
          col.display({
            id: "acciones",
            header: "Acciones",
            cell: ({ row }) => (
              <div className="flex items-center justify-end gap-4">
                <ModalElemento catalogo={c} elemento={row.original} categorias={categorias} />
                <BotonActivo catalogo={c} elemento={row.original} />
              </div>
            ),
          }),
        ]
      : []),
  ]);
}

function Tarjeta({
  c,
  e,
  gestiona,
  categorias,
}: {
  c: CodigoCatalogo;
  e: Elemento;
  gestiona: boolean;
  categorias: OpcionCategoria[];
}) {
  const def = CATALOGOS[c];
  const principal = def.campos.find((x) => x.clave === def.principal)!;
  const resto = def.campos.filter((x) => x.clave !== def.principal);
  return (
    <div className={`px-5 py-4 ${e.activo ? "" : "text-muted"}`}>
      <div className="flex items-start justify-between gap-3">
        <p className="font-medium">{mostrar(principal, e.valores, categorias)}</p>
        <Estado activo={e.activo} />
      </div>
      {resto.length > 0 && (
        <dl className="mt-2 grid gap-1 text-xs">
          {resto.map((x) => (
            <div key={x.clave} className="flex gap-2">
              <dt className="shrink-0 text-muted">{x.etiqueta}:</dt>
              <dd className="min-w-0 break-words whitespace-pre-line text-fg/80">
                {mostrar(x, e.valores, categorias)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {gestiona && (
        <div className="mt-3 flex min-h-11 items-center gap-5">
          <ModalElemento catalogo={c} elemento={e} categorias={categorias} />
          <BotonActivo catalogo={c} elemento={e} />
        </div>
      )}
    </div>
  );
}

// Catálogos y Cargos: la página llega hidratada; cambiar de catálogo, buscar, filtrar, ordenar o paginar
// pide solo esa página (la anterior se ve atenuada mientras tanto). Guardar la vuelve a pedir sola.
// `verCargos`: el grupo Personal solo para planificador y gerente (el GET lo vuelve a exigir).
export function ListaCatalogo({
  inicial,
  gestiona,
  verCargos,
}: {
  inicial: ConsultaCatalogo;
  gestiona: boolean;
  verCargos: boolean;
}) {
  const { consulta, cambiar, cambiarLuego } = useConsultaUrl(
    inicial,
    consultaCatalogoAParams,
    leerCatalogos,
    CLAVES_CONSULTA_CATALOGO,
  );
  const grupos = verCargos ? GRUPOS_CATALOGO : GRUPOS_CATALOGO.filter((g) => g.titulo !== "Personal");
  const r = useQuery(catalogosCache.lista(consulta));
  if (r.isError && !r.data) throw r.error;
  // Mientras llega otro catálogo se ven las filas anteriores con sus columnas (no las del nuevo).
  const c = r.data?.catalogo ?? consulta.c;
  const categorias = useMemo(() => r.data?.categorias ?? [], [r.data?.categorias]);
  const columnas = useMemo(
    () => columnasCatalogo(c, gestiona, categorias),
    [c, gestiona, categorias],
  );
  const tabla = useTablaManual({
    columnas,
    filas: r.data?.filas ?? SIN_FILAS,
    orden: consulta.orden === "principal" ? "principal" : null,
    dir: consulta.dir,
    alOrdenar: (_, dir) => cambiar({ orden: "principal", dir }),
  });

  const def = CATALOGOS[consulta.c];
  const { icono: Icono, color, grupo } = estiloDe(consulta.c);
  const total = r.data?.total ?? 0;
  const elegir = (nuevo: CodigoCatalogo) => {
    cambiar({ c: nuevo, q: "", estado: "todos", orden: "natural", dir: "asc" });
  };

  const tablaCatalogo = (
    <section className={`${tarjeta} min-w-0 overflow-hidden`}>
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-5 py-5 sm:px-6">
        <div className="flex min-w-0 items-start gap-3.5">
          <span
            className="grid size-11 shrink-0 place-items-center rounded-xl ring-1 ring-inset ring-border"
            style={{ color, background: `color-mix(in oklab, ${color} 12%, transparent)` }}
          >
            <Icono width={22} height={22} />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
              {grupo}
            </p>
            <h2 className="flex flex-wrap items-center gap-2 text-lg font-semibold tracking-[-0.02em]">
              {def.titulo}
              <span className="rounded-full border border-border bg-surface-2/60 px-2 py-0.5 font-mono text-[11px] font-normal text-muted tabular-nums">
                {total}
              </span>
            </h2>
            <p className="mt-0.5 text-sm text-muted">{def.descripcion}</p>
          </div>
        </div>
        {gestiona && r.data && (
          <ModalElemento key={consulta.c} catalogo={consulta.c} categorias={categorias} />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3.5 sm:px-6">
        <PestanasFiltro
          etiqueta="Estado"
          opciones={ESTADOS}
          actual={consulta.estado}
          alElegir={(estado) => cambiar({ estado })}
        />
        <Buscador
          key={consulta.c}
          etiqueta={`Buscar por ${def.campos.find((x) => x.clave === def.principal)?.etiqueta.toLowerCase()}`}
          inicial={consulta.q}
          alEscribir={(q) => cambiarLuego({ q })}
        />
      </div>

      <TablaDatos
        tabla={tabla}
        tarjeta={(e) => <Tarjeta c={c} e={e} gestiona={gestiona} categorias={categorias} />}
        vacio={
          consulta.q || consulta.estado !== "todos"
            ? "Ningún elemento coincide con la búsqueda o el filtro."
            : `Todavía no hay elementos.${gestiona ? " Crea el primero con «Nuevo»." : ""}`
        }
        cargando={r.isPlaceholderData}
        textoCarga={consulta.c === "cargos" ? "Cargando cargos…" : "Cargando catálogo…"}
        pagina={r.data?.pagina ?? consulta.pagina}
        total={total}
        alCambiarPagina={(pagina) => cambiar({ pagina })}
        anchoMinimo="min-w-[36rem]"
        aLaDerecha={["acciones"]}
      />
    </section>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
      {/* Celular y tablet: un selector con los grupos. PC: menú lateral. */}
      <div className="lg:hidden">
        <label htmlFor="elegir-catalogo" className="mb-1.5 block text-sm font-medium">
          Catálogo
        </label>
        <select
          id="elegir-catalogo"
          key={consulta.c}
          defaultValue={consulta.c}
          onChange={(ev) => elegir(ev.target.value as CodigoCatalogo)}
          className={`${campo} min-h-11`}
        >
          {grupos.map((g) => (
            <optgroup key={g.titulo} label={g.titulo}>
              {g.catalogos.map((x) => (
                <option key={x} value={x}>
                  {CATALOGOS[x].titulo}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      <nav
        aria-label="Catálogos"
        className={`${tarjeta} hidden p-2 lg:sticky lg:top-6 lg:block`}
      >
        {grupos.map((g) => {
          const { icono: IconoGrupo, color: colorGrupo } = ESTILO_GRUPO[g.titulo];
          return (
            <div key={g.titulo} className="py-1.5">
              <p className="flex items-center gap-2 px-3 pt-1.5 pb-1 font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                <IconoGrupo width={13} height={13} style={{ color: colorGrupo }} />
                {g.titulo}
              </p>
              {g.catalogos.map((x) => {
                const activo = x === consulta.c;
                return (
                  <button
                    key={x}
                    type="button"
                    onClick={() => elegir(x)}
                    aria-current={activo ? "page" : undefined}
                    className={`relative flex w-full items-center rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                      activo
                        ? "bg-primary-soft font-semibold text-fg"
                        : "text-muted hover:bg-surface-2 hover:text-fg"
                    }`}
                  >
                    {activo && (
                      <span
                        aria-hidden
                        className="absolute inset-y-1.5 left-0 w-1 rounded-full"
                        style={{ background: colorGrupo }}
                      />
                    )}
                    {CATALOGOS[x].titulo}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>
      {tablaCatalogo}
    </div>
  );
}

const SIN_FILAS: Elemento[] = [];
