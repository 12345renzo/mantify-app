"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import type {
  CuentaFila,
  PersonaFila,
  ResumenPersonal,
} from "@/modules/identidad/application/consultas";
import {
  CLAVES_CUENTAS,
  CLAVES_PERSONAS,
  cuentasAParams,
  leerConsultaCuentas,
  leerConsultaPersonas,
  personasAParams,
  type ConsultaCuentas,
  type ConsultaPersonas,
} from "@/modules/identidad/application/esquemas";
import { ETIQUETA_ROL, ROLES_EMPRESA, esRol } from "@/modules/identidad/domain/permisos";
import { hayCupo } from "@/modules/identidad/domain/reglas-persona-cuenta";
import { AccionesCuenta } from "@/modules/identidad/ui/acciones-cuenta";
import { BotonPersona } from "@/modules/identidad/ui/boton-persona";
import { BotonRestablecerClave } from "@/modules/identidad/ui/boton-restablecer-clave";
import { ModalCuenta } from "@/modules/identidad/ui/modal-cuenta";
import { personalCache } from "@/modules/identidad/ui/personal-cache";
import { boton, tarjeta } from "@/shared/ui/estilos";
import { formatoFechaHora } from "@/shared/ui/formato";
import { IconoPersonas } from "@/shared/ui/iconos";
import { Buscador, Selector } from "@/shared/ui/tabla/filtros-tabla";
import { PestanasFiltro } from "@/shared/ui/tabla/pestanas-filtro";
import { columnasDe, TablaDatos, useTablaManual } from "@/shared/ui/tabla/tabla-datos";
import { useConsultaUrl } from "@/shared/ui/tabla/use-consulta-url";
import {
  asignarPersonaAction,
  crearCuentaAction,
  darBajaAction,
  desactivarCuentaAction,
  restablecerClaveAction,
  reactivarAction,
} from "./actions";
import { ModalEditarPersona, ModalRolCuenta } from "./modales-edicion";
import { ModalPersona } from "./modal-persona";

// Quién mira y qué puede hacer (lo calcula el servidor con el dominio; aquí solo se usa para pintar
// botones: cada action vuelve a revisar el permiso).
export type PermisosPersonal = {
  empresaId: string | null;
  actorId: string;
  gestiona: boolean;
  rolesGestionables: readonly string[];
  // En la ficha de empresa (superadmin) no se cambia el rol desde la tabla.
  cambiaRol: boolean;
  // Cuentas a las que puede poner una clave nueva (superadmin: solo planificadores).
  rolesRestablecibles: readonly string[];
};

const etiquetaRol = (rol: string) => (esRol(rol) ? ETIQUETA_ROL[rol] : rol);
const opcionesRol = (roles: readonly string[]) =>
  roles.map((valor) => ({ valor, etiqueta: etiquetaRol(valor) }));

// El resumen ya viene hidratado; hasta que llegue uno nuevo se usa el anterior.
function useResumen(empresaId: string | null): ResumenPersonal | undefined {
  return useQuery(personalCache.resumen(empresaId)).data;
}

const pill = "inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap";

// --- Botones del encabezado -------------------------------------------------------------------------

export function AccionesPersonal({ permisos }: { permisos: PermisosPersonal }) {
  const r = useResumen(permisos.empresaId);
  if (!r || !permisos.gestiona) return null;
  return (
    <>
      <ModalPersona cargos={r.cargos} />
      {hayCupo(r.cupo) ? (
        <ModalCuenta
          textoDisparador="Nueva cuenta"
          titulo="Nueva cuenta"
          descripcion="Da acceso a Mantify a una persona. La contraseña se genera y se muestra una sola vez."
          accion={crearCuentaAction}
          modo={{ tipo: "crear", roles: opcionesRol(permisos.rolesGestionables) }}
          personasLibres={r.personasLibres}
          cargos={r.cargos}
          textoBoton="Crear cuenta"
        />
      ) : (
        <span className={`${boton.primario} cursor-not-allowed opacity-50`} title="Sin cupo en tu plan">
          Sin cupo
        </span>
      )}
    </>
  );
}

// --- Panel del cupo ---------------------------------------------------------------------------------

export function PanelCupo({ empresaId }: { empresaId: string | null }) {
  const r = useResumen(empresaId);
  if (!r) return null;
  const { cupo, cuentasLibres: libres } = r;
  const conCupo = hayCupo(cupo);
  const pct = cupo.maximo ? Math.min(100, (cupo.usados / cupo.maximo) * 100) : 0;
  return (
    <section
      className="grano relative mb-6 overflow-hidden rounded-[var(--radius-panel)] border border-[var(--fuerte-border)] p-5 text-[var(--fuerte-fg)] shadow-[var(--shadow-pop)] sm:p-6"
      style={{
        backgroundImage:
          "linear-gradient(140deg, var(--fuerte-1) 0%, var(--fuerte-2) 60%, var(--fuerte-3) 100%)",
      }}
    >
      <div
        className="reticula pointer-events-none absolute inset-0 text-[var(--fuerte-fg)] opacity-[0.05]"
        style={{ maskImage: "radial-gradient(ellipse at 20% 0%, black 5%, transparent 68%)" }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -top-24 right-0 size-64 rounded-full opacity-50 blur-2xl"
        style={{
          background:
            "radial-gradient(circle, color-mix(in srgb, var(--fuerte-accent) 20%, transparent), transparent 70%)",
        }}
        aria-hidden="true"
      />
      <div className="relative flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-[9.5px] font-semibold tracking-[0.16em] text-[var(--fuerte-muted)] uppercase">
            <IconoPersonas width={13} height={13} className="text-[var(--fuerte-accent)]" />
            Cuentas de tu plan
          </p>
          <p className="cifra mt-2 text-4xl leading-none font-semibold">
            {cupo.usados}
            <span className="ml-1.5 text-base font-normal text-[var(--fuerte-muted)]">
              {cupo.maximo ? `de ${cupo.maximo}` : "· sin límite"}
            </span>
          </p>
          <p className="mt-2 font-mono text-[10px] tracking-[0.08em] text-[var(--fuerte-muted)] uppercase">
            {cupo.maximo
              ? `${Math.max(0, cupo.maximo - cupo.usados)} disponibles`
              : "Accesos ilimitados en este plan"}
          </p>
        </div>
        {libres > 0 && (
          <p className="max-w-xs rounded-xl border border-[var(--fuerte-warn-border)] bg-[var(--fuerte-warn-bg)] px-3 py-2 text-xs leading-relaxed text-[var(--fuerte-warn-fg)]">
            {libres} {libres === 1 ? "cuenta libre" : "cuentas libres"}: asígnalas a una persona en lugar
            de crear otra.
          </p>
        )}
      </div>
      {cupo.maximo && (
        <div className="relative mt-5">
          <div className="h-2 overflow-hidden rounded-full bg-[var(--fuerte-track)]" aria-hidden="true">
            <div
              className="h-full rounded-full transition-[width] duration-500"
              style={{
                width: `${pct}%`,
                backgroundImage: conCupo
                  ? "linear-gradient(90deg, var(--fuerte-bar-1), var(--fuerte-bar-2))"
                  : "linear-gradient(90deg, var(--fuerte-bar-warn-1), var(--fuerte-bar-warn-2))",
                boxShadow: "0 0 14px color-mix(in srgb, var(--fuerte-bar-2) 35%, transparent)",
              }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between font-mono text-[9.5px] tracking-[0.08em] text-[var(--fuerte-muted)] uppercase">
            <span>{Math.round(pct)}% del cupo</span>
            <span>Cuentas · Membresía</span>
          </div>
        </div>
      )}
    </section>
  );
}

// --- Piezas comunes de las dos tablas ---------------------------------------------------------------

function Cabecera({ titulo, texto, total }: { titulo: string; texto: string; total?: number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4 sm:px-6">
      <div>
        <h2 className="text-base font-semibold tracking-[-0.02em]">{titulo}</h2>
        <p className="mt-0.5 text-sm text-muted">{texto}</p>
      </div>
      {total !== undefined && (
        <span className="rounded-full border border-border bg-surface-2/60 px-2.5 py-1 font-mono text-[10px] text-muted tabular-nums">
          {total}
        </span>
      )}
    </div>
  );
}

const SIN_CUENTAS: CuentaFila[] = [];
const SIN_PERSONAS: PersonaFila[] = [];

// --- Cuentas ----------------------------------------------------------------------------------------

function PersonaDeCuenta({ c }: { c: CuentaFila }) {
  if (!c.activa) return <span className={`${pill} bg-surface-2 text-muted`}>Inactiva</span>;
  if (c.persona) return <>{c.persona.nombre}</>;
  return (
    <span className={`${pill} inline-flex items-center gap-1.5 bg-warn-soft text-warn`}>
      <span className="size-1.5 rounded-full bg-warn" />
      Sin persona · sin acceso
    </span>
  );
}

function AccionesDeCuenta({
  c,
  permisos: p,
  resumen,
}: {
  c: CuentaFila;
  permisos: PermisosPersonal;
  resumen: ResumenPersonal | undefined;
}) {
  if (!resumen || !p.gestiona || c.id === p.actorId || !p.rolesGestionables.includes(c.rol)) {
    return null;
  }
  return (
    <div className="flex flex-wrap items-center justify-end gap-4">
      {p.cambiaRol && c.activa && (
        <ModalRolCuenta
          cuentaId={c.id}
          correo={c.correo}
          rol={c.rol}
          roles={opcionesRol(p.rolesGestionables)}
        />
      )}
      {c.activa && c.persona && p.rolesRestablecibles.includes(c.rol) && (
        <BotonRestablecerClave
          cuentaId={c.id}
          datos={{ correo: c.correo, rol: etiquetaRol(c.rol), persona: c.persona.nombre }}
          accion={restablecerClaveAction}
        />
      )}
      <AccionesCuenta
        cuenta={c}
        etiquetaRol={etiquetaRol(c.rol)}
        personasLibres={resumen.personasLibres}
        cargos={resumen.cargos}
        conCupo={hayCupo(resumen.cupo)}
        acciones={{ asignar: asignarPersonaAction, desactivar: desactivarCuentaAction }}
      />
    </div>
  );
}

const colC = columnasDe<CuentaFila>();

function columnasCuentas(permisos: PermisosPersonal, resumen: ResumenPersonal | undefined) {
  return colC.columns([
    colC.accessor("correo", {
      header: "Correo",
      cell: ({ row: { original: c } }) => (
        <span className="font-medium">
          {c.correo}
          {c.id === permisos.actorId && (
            <span className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[9px] text-muted uppercase">
              tú
            </span>
          )}
        </span>
      ),
    }),
    colC.accessor("rol", {
      header: "Rol",
      cell: ({ getValue }) => <span className="text-muted">{etiquetaRol(getValue())}</span>,
    }),
    colC.display({
      id: "persona",
      header: "Persona",
      cell: ({ row }) => <PersonaDeCuenta c={row.original} />,
    }),
    colC.accessor("ultimoAcceso", {
      id: "acceso",
      header: "Último ingreso",
      sortDescFirst: true,
      cell: ({ getValue }) => {
        const v = getValue();
        return (
          <span className="font-mono text-[11px] text-muted">{v ? formatoFechaHora(v) : "Nunca"}</span>
        );
      },
    }),
    colC.display({
      id: "acciones",
      header: "Acciones",
      cell: ({ row }) => <AccionesDeCuenta c={row.original} permisos={permisos} resumen={resumen} />,
    }),
  ]);
}

const aParamsCuentas = (k: ConsultaCuentas) => cuentasAParams(k);
const leerCuentas = (p: Record<string, string>) => leerConsultaCuentas(p);
const ESTADOS_CUENTA = [
  ["todas", "Todas"],
  ["activas", "Activas"],
  ["inactivas", "Inactivas"],
] as const;

export function TablaCuentas({
  inicial,
  permisos,
  titulo = "Cuentas",
  texto = "Accesos a Mantify. Una cuenta sin persona no puede entrar.",
}: {
  inicial: ConsultaCuentas;
  permisos: PermisosPersonal;
  titulo?: string;
  texto?: string;
}) {
  const { consulta, cambiar, cambiarLuego } = useConsultaUrl(
    inicial,
    aParamsCuentas,
    leerCuentas,
    CLAVES_CUENTAS,
  );
  const r = useQuery(personalCache.cuentas(permisos.empresaId, consulta));
  if (r.isError && !r.data) throw r.error;
  const resumen = useResumen(permisos.empresaId);
  const columnas = useMemo(() => columnasCuentas(permisos, resumen), [permisos, resumen]);
  const tabla = useTablaManual({
    columnas,
    filas: r.data?.filas ?? SIN_CUENTAS,
    orden: consulta.orden,
    dir: consulta.dir,
    alOrdenar: (orden, dir) => cambiar({ orden: orden as ConsultaCuentas["orden"], dir }),
  });
  const filtrado = Boolean(consulta.q || consulta.rol || consulta.estado !== "todas");
  return (
    <section className={`${tarjeta} mb-6 overflow-hidden`}>
      <Cabecera titulo={titulo} texto={texto} total={r.data?.total} />
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3.5 sm:px-6">
        <PestanasFiltro
          etiqueta="Estado de las cuentas"
          opciones={ESTADOS_CUENTA}
          actual={consulta.estado}
          alElegir={(estado) => cambiar({ estado })}
        />
        <div className="flex w-full flex-wrap gap-3 sm:ml-auto sm:w-auto">
          <Selector
            etiqueta="Rol"
            inicial={consulta.rol ?? ""}
            opciones={ROLES_EMPRESA.map((rol) => ({ valor: rol, texto: ETIQUETA_ROL[rol] }))}
            alElegir={(v) => cambiar({ rol: (v || undefined) as ConsultaCuentas["rol"] })}
          />
          <Buscador
            etiqueta="Buscar por correo"
            inicial={consulta.q}
            alEscribir={(q) => cambiarLuego({ q })}
          />
        </div>
      </div>
      <TablaDatos
        tabla={tabla}
        tarjeta={(c) => (
          <div className={`px-5 py-4 ${c.activa ? "" : "text-muted"}`}>
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 font-medium break-all">{c.correo}</p>
              <span className="shrink-0 rounded-md border border-border bg-surface-2/60 px-2 py-0.5 text-xs text-muted">
                {etiquetaRol(c.rol)}
              </span>
            </div>
            <div className="mt-2 text-sm">
              <PersonaDeCuenta c={c} />
            </div>
            <p className="mt-1 font-mono text-[11px] text-muted">
              Último ingreso: {c.ultimoAcceso ? formatoFechaHora(c.ultimoAcceso) : "Nunca"}
            </p>
            <div className="mt-3 flex min-h-11 items-center">
              <AccionesDeCuenta c={c} permisos={permisos} resumen={resumen} />
            </div>
          </div>
        )}
        vacio={filtrado ? "Ninguna cuenta coincide con la búsqueda o el filtro." : "Todavía no hay cuentas."}
        cargando={r.isPlaceholderData}
        textoCarga="Cargando cuentas…"
        pagina={r.data?.pagina ?? consulta.pagina}
        total={r.data?.total ?? 0}
        alCambiarPagina={(pagina) => cambiar({ pagina })}
        anchoMinimo="min-w-[44rem]"
        aLaDerecha={["acciones"]}
      />
    </section>
  );
}

// --- Personal ---------------------------------------------------------------------------------------

function AccionesDePersona({
  p,
  permisos: x,
  resumen,
}: {
  p: PersonaFila;
  permisos: PermisosPersonal;
  resumen: ResumenPersonal | undefined;
}) {
  const puede =
    resumen &&
    x.gestiona &&
    p.cuentaId !== x.actorId &&
    (!p.rolCuenta || x.rolesGestionables.includes(p.rolCuenta));
  if (!puede) return null;
  return (
    <div className="flex items-center justify-end gap-4">
      <ModalEditarPersona
        personaId={p.id}
        cargos={resumen.cargos}
        valores={{
          nombres: p.nombres,
          apellidos: p.apellidos,
          tipoDocumento: p.tipoDocumento ?? "",
          numeroDocumento: p.numeroDocumento ?? "",
          cargoId: p.cargoId ?? "",
          telefono: p.telefono ?? "",
          tipoVinculo: p.tipoVinculo ?? "",
        }}
      />
      <BotonPersona
        personaId={p.id}
        datos={{ nombre: `${p.nombres} ${p.apellidos}`, documento: p.documento, cargo: p.cargo }}
        tipo={p.activa ? "baja" : "retorno"}
        accion={p.activa ? darBajaAction : reactivarAction}
      />
    </div>
  );
}

function EstadoPersona({ activa }: { activa: boolean }) {
  return activa ? (
    <span className={`${pill} bg-ok-soft text-ok`}>Activa</span>
  ) : (
    <span className={`${pill} bg-surface-2 text-muted`}>De baja</span>
  );
}

function NombrePersona({ p }: { p: PersonaFila }) {
  return (
    <span className="font-medium">
      {p.apellidos}, {p.nombres}
      {p.tipoVinculo === "CONTRATISTA" && (
        <span className="ml-2 rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wide text-muted uppercase">
          Contratista
        </span>
      )}
    </span>
  );
}

const colP = columnasDe<PersonaFila>();

function columnasPersonas(permisos: PermisosPersonal, resumen: ResumenPersonal | undefined) {
  return colP.columns([
    colP.accessor("apellidos", {
      header: "Nombre",
      cell: ({ row }) => <NombrePersona p={row.original} />,
    }),
    colP.display({
      id: "documento",
      header: "Documento",
      cell: ({ row }) => (
        <span className="font-mono text-[11px] tabular-nums">{row.original.documento ?? "—"}</span>
      ),
    }),
    colP.display({
      id: "cargo",
      header: "Cargo",
      cell: ({ row }) => <span className="text-muted">{row.original.cargo ?? "—"}</span>,
    }),
    colP.display({
      id: "cuenta",
      header: "Cuenta",
      cell: ({ row }) => (
        <span className="text-muted">
          {row.original.rolCuenta ? etiquetaRol(row.original.rolCuenta) : "Sin cuenta"}
        </span>
      ),
    }),
    colP.accessor("activa", {
      id: "estado",
      header: "Estado",
      cell: ({ getValue }) => <EstadoPersona activa={getValue()} />,
    }),
    colP.display({
      id: "acciones",
      header: "Acciones",
      cell: ({ row }) => <AccionesDePersona p={row.original} permisos={permisos} resumen={resumen} />,
    }),
  ]);
}

const aParamsPersonas = (k: ConsultaPersonas) => personasAParams(k);
const leerPersonas = (p: Record<string, string>) => leerConsultaPersonas(p);
const ESTADOS_PERSONA = [
  ["todas", "Todas"],
  ["activas", "Activas"],
  ["baja", "De baja"],
] as const;

export function TablaPersonas({
  inicial,
  permisos,
}: {
  inicial: ConsultaPersonas;
  permisos: PermisosPersonal;
}) {
  const { consulta, cambiar, cambiarLuego } = useConsultaUrl(
    inicial,
    aParamsPersonas,
    leerPersonas,
    CLAVES_PERSONAS,
  );
  const r = useQuery(personalCache.personas(permisos.empresaId, consulta));
  if (r.isError && !r.data) throw r.error;
  const resumen = useResumen(permisos.empresaId);
  const columnas = useMemo(() => columnasPersonas(permisos, resumen), [permisos, resumen]);
  const tabla = useTablaManual({
    columnas,
    filas: r.data?.filas ?? SIN_PERSONAS,
    orden: consulta.orden,
    dir: consulta.dir,
    alOrdenar: (orden, dir) => cambiar({ orden: orden as ConsultaPersonas["orden"], dir }),
  });
  const filtrado = Boolean(consulta.q || consulta.cargo || consulta.estado !== "todas");
  return (
    <section className={`${tarjeta} overflow-hidden`}>
      <Cabecera
        titulo="Personal"
        texto="Puede haber personas sin cuenta, como técnicos de cuadrilla."
        total={r.data?.total}
      />
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3.5 sm:px-6">
        <PestanasFiltro
          etiqueta="Estado del personal"
          opciones={ESTADOS_PERSONA}
          actual={consulta.estado}
          alElegir={(estado) => cambiar({ estado })}
        />
        <div className="flex w-full flex-wrap gap-3 sm:ml-auto sm:w-auto">
          <Selector
            etiqueta="Cargo"
            inicial={consulta.cargo ?? ""}
            opciones={(resumen?.cargos ?? []).map((c) => ({
              valor: c.id,
              texto: c.activo ? c.nombre : `${c.nombre} (inactivo)`,
            }))}
            alElegir={(v) => cambiar({ cargo: v || undefined })}
          />
          <Buscador
            etiqueta="Buscar por nombre o documento"
            inicial={consulta.q}
            alEscribir={(q) => cambiarLuego({ q })}
          />
        </div>
      </div>
      <TablaDatos
        tabla={tabla}
        tarjeta={(p) => (
          <div className={`px-5 py-4 ${p.activa ? "" : "text-muted"}`}>
            <div className="flex items-start justify-between gap-3">
              <NombrePersona p={p} />
              <EstadoPersona activa={p.activa} />
            </div>
            <p className="mt-1.5 text-xs text-muted">
              {[p.cargo, p.documento, p.rolCuenta ? `Cuenta: ${etiquetaRol(p.rolCuenta)}` : "Sin cuenta"]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <div className="mt-3 flex min-h-11 items-center">
              <AccionesDePersona p={p} permisos={permisos} resumen={resumen} />
            </div>
          </div>
        )}
        vacio={
          filtrado
            ? "Ninguna persona coincide con la búsqueda o el filtro."
            : "Todavía no hay personas registradas."
        }
        cargando={r.isPlaceholderData}
        textoCarga="Cargando personal…"
        pagina={r.data?.pagina ?? consulta.pagina}
        total={r.data?.total ?? 0}
        alCambiarPagina={(pagina) => cambiar({ pagina })}
        anchoMinimo="min-w-[48rem]"
        aLaDerecha={["acciones"]}
      />
    </section>
  );
}

// --- Ficha de empresa (superadmin) ------------------------------------------------------------------

// El superadmin da de alta al planificador de la empresa; el planificador crea al resto de su equipo.
export function CrearCuentaEmpresa({ empresaId }: { empresaId: string }) {
  const r = useResumen(empresaId);
  if (!r) return null;
  const { tienePlanificador, cupo } = r;
  return (
    <div className={`${tarjeta} flex flex-wrap items-center justify-between gap-4 p-5 sm:px-6`}>
      <p className="min-w-0 flex-1 text-sm leading-relaxed text-muted">
        <span className="mr-2 rounded-full border border-border bg-surface-2/60 px-2.5 py-1 font-mono text-[10px] tabular-nums">
          {cupo.usados}
          {cupo.maximo ? ` / ${cupo.maximo}` : " / ∞"} usadas
        </span>
        {tienePlanificador
          ? "Normalmente el planificador crea las cuentas de su equipo."
          : "La empresa empieza con su planificador. Él crea luego las cuentas de su equipo."}
      </p>
      {hayCupo(cupo) ? (
        <ModalCuenta
          textoDisparador={tienePlanificador ? "Crear cuenta" : "Crear planificador"}
          titulo={tienePlanificador ? "Nueva cuenta" : "Crear el planificador"}
          descripcion="La contraseña se genera y se muestra una sola vez. Entrégasela a la persona."
          accion={crearCuentaAction}
          modo={{ tipo: "crear", empresaId, roles: opcionesRol(ROLES_EMPRESA) }}
          personasLibres={r.personasLibres}
          cargos={r.cargos}
          textoBoton="Crear cuenta"
        />
      ) : (
        <p className="text-sm text-bad">La empresa llegó al límite de cuentas de su plan.</p>
      )}
    </div>
  );
}
