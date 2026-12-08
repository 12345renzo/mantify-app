"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { memo, useCallback, useId, useMemo, useRef, useState, useTransition } from "react";
import type { ReporteEstatus } from "@/modules/estatus/application/casos-uso";
import {
  capturaSchema,
  cierreSchema,
  MOTIVO_REAPERTURA_MAX,
  reaperturaSchema,
} from "@/modules/estatus/application/esquemas";
import type {
  EventoAuditoria,
  FilaEstatus,
  Supervisor,
  Ubicacion,
} from "@/modules/estatus/application/repositorios";
import { diferencias, validarCierre, type Problema } from "@/modules/estatus/domain/cierre";
import {
  cambiarEstado,
  ESTADOS,
  esDisponible,
  ETIQUETA_ESTADO,
  faltantes,
  leerHoras,
  MOTIVO_MAX,
  OBSERVACIONES_MAX,
  sugerencia,
  UBICACION_MAX,
  type Estado,
} from "@/modules/estatus/domain/estados";
import { resumir, type Resumen } from "@/modules/estatus/domain/indicadores";
import { estatusCache } from "@/modules/estatus/ui/estatus-cache";
import { Campo } from "@/shared/ui/campo";
import { PildoraCarga } from "@/shared/ui/carga-filtros";
import { boton, campo, campo2, tarjeta } from "@/shared/ui/estilos";
import { formatoFecha, formatoFechaHora } from "@/shared/ui/formato";
import { PieFormulario, useAccionModal, useModal } from "@/shared/ui/formulario-modal";
import { IconoAbajo, IconoAtras, IconoBasura, IconoCandado, IconoEstatus } from "@/shared/ui/iconos";
import { Modal } from "@/shared/ui/modal";
import { erroresZod, useFormulario, type Errores } from "@/shared/ui/use-formulario";
import { Encabezado } from "../../encabezado";
import {
  agregarNuevosAction,
  cerrarReporteAction,
  eliminarBorradorAction,
  guardarEquipoAction,
  guardarObservacionesAction,
  reabrirReporteAction,
  type EstadoEstatus,
} from "../actions";
import {
  BarraEstados,
  chip,
  colorCategoria,
  EtiquetaSituacion,
  Indicadores,
  pill,
  PildoraEstado,
  td,
  th,
  TONO_ESTADO,
} from "../piezas";

// Lo que se edita de un equipo: las horas quedan como texto mientras se escriben (aceptan coma).
type Fila = FilaEstatus & { horasTexto: string };
type Categoria = { id: string; nombre: string; color: string };
type Permisos = {
  puedeEditar: boolean;
  puedeEliminar: boolean;
  puedeCerrar: boolean;
  puedeCrearUbicacion: boolean;
  // Persona de quien mira: decide si el V°B° es «la propia firma».
  yo: string | null;
};

const OTRO = "__otro";
const FALTANTES = "FALTANTES";

const capturaDe = (f: Fila) => ({
  estado: f.estado,
  horas: leerHoras(f.horasTexto) ?? null,
  motivo: f.motivo,
});

// Qué le falta para cerrar el día; las horas mal escritas también cuentan.
const pendientesDe = (f: Fila) =>
  leerHoras(f.horasTexto) === undefined ? ["Horas no válidas"] : faltantes(capturaDe(f));

// Busca por código sin importar guiones, espacios ni mayúsculas.
const normalizar = (s: string) => s.toLowerCase().replace(/[\s\-_]/g, "");

const conteoDe = (filas: Fila[]) =>
  Object.fromEntries(ESTADOS.map((e) => [e, filas.filter((f) => f.estado === e).length])) as Record<
    Estado,
    number
  >;

export function ReporteEstatusVista(props: { fecha: string } & Permisos) {
  const r = useQuery(estatusCache.reporte(props.fecha));
  if (r.isError && !r.data) throw r.error;
  if (!r.data) return null;
  // Datos nuevos del servidor (cerrar, reabrir, equipos nuevos, ubicación creada): se arranca de ellos.
  return <Reporte key={r.dataUpdatedAt} datos={r.data} {...props} />;
}

// «Con datos faltantes» guarda qué equipos faltaban al elegirlo: al completar uno no desaparece
// mientras se escribe (se perdería lo que aún no se guardó).
type Filtro = { q: string; categoria: string; estado: string; faltaban: ReadonlySet<string> };
const SIN_FILTRO: Filtro = { q: "", categoria: "", estado: "", faltaban: new Set() };

function Reporte({ datos, ...p }: { datos: ReporteEstatus } & Permisos) {
  const borrador = datos.situacion === "BORRADOR";
  const editable = borrador && p.puedeEditar;
  const [modo, setModo] = useState<"captura" | "vista">(editable ? "captura" : "vista");
  // Filtro inicial de la captura; cambia (y la vuelve a montar) con «Ver solo los que faltan».
  const [inicial, setInicial] = useState<{ vez: number; filtro: Filtro }>({ vez: 0, filtro: SIN_FILTRO });
  const [filas, setFilas] = useState<Fila[]>(() =>
    datos.filas.map((f) => ({ ...f, horasTexto: f.horas === null ? "" : String(f.horas) })),
  );
  const resumen = useMemo(() => resumir(filas.map(capturaDe)), [filas]);
  const categorias = useMemo(() => {
    const vistas = new Map<string, Categoria>();
    for (const f of datos.filas) {
      if (!vistas.has(f.categoriaId)) {
        vistas.set(f.categoriaId, { id: f.categoriaId, nombre: f.categoria, color: colorCategoria(vistas.size) });
      }
    }
    return [...vistas.values()];
  }, [datos.filas]);

  const cambiar = useCallback(
    (fila: Fila) => setFilas((fs) => fs.map((f) => (f.equipoId === fila.equipoId ? fila : f))),
    [],
  );
  const cache = useQueryClient();
  const recargar = useCallback(() => {
    void cache.invalidateQueries({ queryKey: estatusCache.todo });
  }, [cache]);
  const verFaltantes = () => {
    setModo("captura");
    setInicial((i) => ({
      vez: i.vez + 1,
      filtro: {
        ...SIN_FILTRO,
        estado: FALTANTES,
        faltaban: new Set(filas.filter((f) => pendientesDe(f).length > 0).map((f) => f.equipoId)),
      },
    }));
  };
  const faltan = filas.filter((f) => pendientesDe(f).length > 0).length;

  return (
    <>
      <Encabezado
        icono={IconoEstatus}
        color="var(--mod-estatus)"
        antes={
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Link
              href="/estatus"
              className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted hover:text-fg sm:min-h-0"
            >
              <IconoAtras width={15} height={15} aria-hidden />
              Estatus de equipos
            </Link>
            <EtiquetaSituacion situacion={datos.situacion} />
          </div>
        }
        titulo={`Reporte del ${formatoFecha(datos.fecha)}`}
        descripcion={<Contexto datos={datos} />}
        acciones={
          <Acciones
            datos={datos}
            filas={filas}
            resumen={resumen}
            editable={editable}
            alFaltar={verFaltantes}
            {...p}
          />
        }
      />

      <div className="flex flex-col gap-6">
        <Indicadores resumen={resumen} />

        {editable && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Modo">
            <button type="button" aria-pressed={modo === "captura"} onClick={() => setModo("captura")} className={chip(modo === "captura")}>
              Captura
            </button>
            <button type="button" aria-pressed={modo === "vista"} onClick={() => setModo("vista")} className={chip(modo === "vista")}>
              Vista previa
            </button>
            {faltan > 0 && (
              <span className={`${pill} bg-bad-soft text-bad`}>
                {faltan} {faltan === 1 ? "equipo con datos faltantes" : "equipos con datos faltantes"}
              </span>
            )}
          </div>
        )}

        {editable && modo === "captura" ? (
          <Captura
            key={inicial.vez}
            inicial={inicial.filtro}
            reporteId={datos.id}
            filas={filas}
            categorias={categorias}
            ubicaciones={datos.ubicaciones}
            puedeCrearUbicacion={p.puedeCrearUbicacion}
            onCambio={cambiar}
            alCrearUbicacion={recargar}
          />
        ) : (
          <VistaPrevia filas={filas} categorias={categorias} />
        )}

        <Observaciones reporteId={datos.id} inicial={datos.observaciones} editable={editable} />
        {datos.auditoria.length > 0 && <Auditoria eventos={datos.auditoria} />}
      </div>
    </>
  );
}

function Contexto({ datos }: { datos: ReporteEstatus }) {
  if (datos.situacion === "CERRADO") {
    return (
      <>
        Cerrado por {datos.cerradoPor ?? "—"}
        {datos.cerradoEn && ` el ${formatoFechaHora(datos.cerradoEn)}`} · V°B°:{" "}
        {datos.vbNombre ?? "cajetín en blanco"}
        {datos.vbInsertadoPor && ` (firma insertada por ${datos.vbInsertadoPor})`}
      </>
    );
  }
  return datos.baseFecha
    ? `Copiado del cierre del ${formatoFecha(datos.baseFecha)}. Los cambios se guardan solos.`
    : "Primer reporte. Los cambios se guardan solos.";
}

function Acciones({
  datos,
  filas,
  resumen,
  editable,
  alFaltar,
  puedeEliminar,
  puedeCerrar,
  yo,
}: {
  datos: ReporteEstatus;
  filas: Fila[];
  resumen: Resumen;
  editable: boolean;
  alFaltar: () => void;
} & Permisos) {
  const borrador = datos.situacion === "BORRADOR";
  const [nuevos, agregar, agregando] = useAccionModal<EstadoEstatus>(agregarNuevosAction, () => {}, false, [
    estatusCache.todo,
  ]);
  return (
    <>
      {editable && (
        <form action={agregar}>
          <input type="hidden" name="reporteId" value={datos.id} />
          <button type="submit" disabled={agregando} className={`${boton.secundario} min-h-11`}>
            {agregando ? "Agregando…" : "Equipos nuevos"}
          </button>
          {nuevos.error && (
            <p className="mt-1 text-sm text-bad" role="alert">
              {nuevos.error}
            </p>
          )}
        </form>
      )}
      {puedeEliminar && borrador && !datos.reabierto && <EliminarBorrador reporteId={datos.id} fecha={datos.fecha} />}
      {puedeCerrar && datos.situacion === "CERRADO" && <ReabrirDia reporteId={datos.id} fecha={datos.fecha} />}
      {puedeCerrar && borrador && (
        <CerrarDia datos={datos} filas={filas} resumen={resumen} yo={yo} alFaltar={alFaltar} />
      )}
    </>
  );
}

function EliminarBorrador({ reporteId, fecha }: { reporteId: string; fecha: string }) {
  const m = useModal();
  const [estado, enviar, pendiente] = useAccionModal<EstadoEstatus>(eliminarBorradorAction, m.cerrar, false, [
    estatusCache.todo,
  ]);
  return (
    <>
      <button type="button" onClick={m.abrir} className={`${boton.secundario} min-h-11 text-bad`}>
        <IconoBasura width={16} height={16} aria-hidden />
        Eliminar borrador
      </button>
      <Modal abierto={m.abierto} onCerrar={m.cerrar} titulo="Eliminar borrador">
        <form action={enviar} key={m.vez}>
          <input type="hidden" name="reporteId" value={reporteId} />
          <p className="px-6 py-5 text-sm">
            ¿Eliminar el borrador del {formatoFecha(fecha)}? Se borra todo lo capturado ese día.
          </p>
          <PieFormulario estado={estado} pendiente={pendiente} texto="Eliminar" peligro onCerrar={m.cerrar} />
        </form>
      </Modal>
    </>
  );
}

// Cerrar: si faltan datos, primero la lista de lo que hay que corregir; si no, el resumen y el V°B°.
function CerrarDia({
  datos,
  filas,
  resumen,
  yo,
  alFaltar,
}: {
  datos: ReporteEstatus;
  filas: Fila[];
  resumen: Resumen;
  yo: string | null;
  alFaltar: () => void;
}) {
  const m = useModal();
  const [problemas, setProblemas] = useState<Problema[]>([]);
  const abrir = () => {
    const p = validarCierre(filas.map((f) => ({ ...capturaDe(f), codigo: f.codigo })));
    const malas = filas.filter((f) => leerHoras(f.horasTexto) === undefined);
    setProblemas([
      ...malas.map((f) => ({ codigo: f.codigo, problemas: ["Horas no válidas"] })),
      ...p.filter((x) => !malas.some((f) => f.codigo === x.codigo)),
    ]);
    m.abrir();
  };
  return (
    <>
      <button type="button" onClick={abrir} className={`${boton.primario} min-h-11`}>
        <IconoCandado width={16} height={16} aria-hidden />
        Cerrar día
      </button>
      {problemas.length > 0 ? (
        <Modal
          abierto={m.abierto}
          onCerrar={m.cerrar}
          titulo={`${problemas.length} ${problemas.length === 1 ? "dato por corregir" : "datos por corregir"}`}
          descripcion="Corrige estos equipos antes de cerrar el día."
        >
          <ul className="divide-y divide-border px-6">
            {problemas.map((x) => (
              <li key={x.codigo} className="flex flex-wrap gap-x-3 gap-y-1 py-3 text-sm">
                <span className="font-mono font-semibold text-warn">{x.codigo}</span>
                <span className="text-muted">{x.problemas.join(" · ")}</span>
              </li>
            ))}
          </ul>
          <div className="sticky bottom-0 flex flex-wrap justify-end gap-3 border-t border-border bg-surface px-6 py-4">
            <button type="button" onClick={m.cerrar} className={boton.secundario}>
              Cerrar
            </button>
            <button
              type="button"
              onClick={() => {
                m.cerrar();
                alFaltar();
              }}
              className={boton.primario}
            >
              Ver solo los que faltan
            </button>
          </div>
        </Modal>
      ) : (
        <Modal
          abierto={m.abierto}
          onCerrar={m.cerrar}
          titulo={`Cerrar el ${formatoFecha(datos.fecha)}`}
          descripcion="Queda en el historial y ya no se podrá editar (salvo que se reabra con motivo)."
          confirmarSalida
        >
          <FormularioCierre key={m.vez} datos={datos} resumen={resumen} yo={yo} onCerrar={m.cerrar} />
        </Modal>
      )}
    </>
  );
}

function FormularioCierre({
  datos,
  resumen,
  yo,
  onCerrar,
}: {
  datos: ReporteEstatus;
  resumen: Resumen;
  yo: string | null;
  onCerrar: () => void;
}) {
  const id = useId();
  const esquema = cierreSchema(yo);
  const f = useFormulario<EstadoEstatus>({
    accion: cerrarReporteAction,
    onListo: onCerrar,
    invalidar: [estatusCache.todo],
    validar: (fd) =>
      erroresZod(esquema, {
        reporteId: String(fd.get("reporteId") ?? ""),
        vbPersonaId: String(fd.get("vbPersonaId") ?? ""),
        autorizado: String(fd.get("autorizado") ?? ""),
      }),
  });
  // Si quien cierra es supervisor con firma, viene elegido.
  const propia = datos.supervisores.find((s) => s.personaId === yo && s.tieneFirma);
  const [elegido, setElegido] = useState(propia?.personaId ?? "");
  const persona = datos.supervisores.find((s) => s.personaId === elegido);
  const ajena = !!elegido && elegido !== yo;

  const filasResumen: [string, string][] = [
    ["Total", String(resumen.total)],
    ...ESTADOS.map((e): [string, string] => [ETIQUETA_ESTADO[e], String(cuenta(resumen, e))]),
    ["Disponibilidad", `${resumen.disponibilidad.toFixed(1)}%`],
    ["Horas inoperativas", `${resumen.horas.toFixed(1)} h`],
  ];

  return (
    <form {...f.form}>
      <input type="hidden" name="reporteId" value={datos.id} />
      <div className="flex flex-col gap-5 p-6">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-xl border border-border bg-surface-2/50 p-4 text-sm sm:grid-cols-4">
          {filasResumen.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[10px] font-semibold tracking-[0.08em] text-muted uppercase">{k}</dt>
              <dd className="font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>

        <Campo
          id={`${id}-vb`}
          label="V°B° Supervisor"
          opcional
          error={f.errores.vbPersonaId}
          ayuda="Cada persona registra su firma en Mi cuenta → Firma."
        >
          <select
            id={`${id}-vb`}
            name="vbPersonaId"
            defaultValue={elegido}
            onChange={(e) => setElegido(e.target.value)}
            className={campo}
            aria-invalid={!!f.errores.vbPersonaId}
          >
            <option value="">Sin firma digital (cajetín en blanco)</option>
            {datos.supervisores.map((s: Supervisor) => (
              <option key={s.personaId} value={s.personaId} disabled={!s.tieneFirma}>
                {s.nombre}
                {s.cargo ? ` · ${s.cargo}` : ""}
                {s.tieneFirma ? "" : " (sin firma registrada)"}
              </option>
            ))}
          </select>
        </Campo>

        {persona && (
          <p className="rounded-xl border border-border px-4 py-3 text-sm">
            Firma de <strong>{persona.nombre}</strong> · fecha de cierre: hoy al guardar.
          </p>
        )}

        {ajena && (
          <div>
            <label className="flex items-start gap-3 text-sm">
              <input
                type="checkbox"
                name="autorizado"
                value="true"
                className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]"
                aria-invalid={!!f.errores.autorizado}
              />
              Tengo autorización de esta persona para insertar su firma. El reporte indicará que la insertaste tú.
            </label>
            {f.errores.autorizado && (
              <p data-error className="mt-1.5 text-sm text-bad" role="alert">
                {f.errores.autorizado}
              </p>
            )}
          </div>
        )}
      </div>
      <PieFormulario estado={f.estado} pendiente={f.pendiente} texto="Cerrar día" onCerrar={onCerrar} />
    </form>
  );
}

const cuenta = (r: Resumen, e: Estado) =>
  e === "OPERATIVO" ? r.operativos : e === "STAND_BY" ? r.standBy : e === "INOPERATIVO" ? r.inoperativos : r.conParo;

function ReabrirDia({ reporteId, fecha }: { reporteId: string; fecha: string }) {
  const m = useModal();
  return (
    <>
      <button type="button" onClick={m.abrir} className={`${boton.secundario} min-h-11`}>
        Reabrir
      </button>
      <Modal
        abierto={m.abierto}
        onCerrar={m.cerrar}
        titulo={`Reabrir el ${formatoFecha(fecha)}`}
        descripcion="Queda en la auditoría con tu nombre y se borra el V°B°."
        confirmarSalida
      >
        <FormularioReabrir key={m.vez} reporteId={reporteId} onCerrar={m.cerrar} />
      </Modal>
    </>
  );
}

function FormularioReabrir({ reporteId, onCerrar }: { reporteId: string; onCerrar: () => void }) {
  const id = useId();
  const f = useFormulario<EstadoEstatus>({
    accion: reabrirReporteAction,
    onListo: onCerrar,
    invalidar: [estatusCache.todo],
    validar: (fd) =>
      erroresZod(reaperturaSchema, {
        reporteId: String(fd.get("reporteId") ?? ""),
        motivo: String(fd.get("motivo") ?? ""),
      }),
  });
  return (
    <form {...f.form}>
      <input type="hidden" name="reporteId" value={reporteId} />
      <div className="p-6">
        <Campo id={`${id}-m`} label="Motivo" error={f.errores.motivo}>
          <textarea
            id={`${id}-m`}
            name="motivo"
            rows={3}
            maxLength={MOTIVO_REAPERTURA_MAX}
            className={campo}
            aria-invalid={!!f.errores.motivo}
          />
        </Campo>
      </div>
      <PieFormulario estado={f.estado} pendiente={f.pendiente} texto="Reabrir" onCerrar={onCerrar} />
    </form>
  );
}

function Captura({
  inicial,
  reporteId,
  filas,
  categorias,
  ubicaciones,
  puedeCrearUbicacion,
  onCambio,
  alCrearUbicacion,
}: {
  inicial: Filtro;
  reporteId: string;
  filas: Fila[];
  categorias: Categoria[];
  ubicaciones: Ubicacion[];
  puedeCrearUbicacion: boolean;
  onCambio: (f: Fila) => void;
  alCrearUbicacion: () => void;
}) {
  const id = useId();
  const [filtro, setFiltro] = useState<Filtro>(inicial);
  const [pintando, startTransition] = useTransition();
  const filtrar = (cambio: Partial<Filtro>) => startTransition(() => setFiltro((f) => ({ ...f, ...cambio })));
  // Acordeón: todas abiertas; la persona cierra las que quiera.
  const [cerradas, setCerradas] = useState<ReadonlySet<string>>(new Set());
  const alternar = (cat: string) =>
    setCerradas((c) => {
      const s = new Set(c);
      if (!s.delete(cat)) s.add(cat);
      return s;
    });

  const visibles = filtrarFilas(filas, filtro);

  return (
    <section className="flex flex-col gap-4">
      <div role="search" className={`${tarjeta} flex flex-wrap items-center gap-2 p-4 sm:p-5`}>
        <label className="sr-only" htmlFor={`${id}-q`}>
          Buscar código
        </label>
        <input
          id={`${id}-q`}
          type="search"
          placeholder="Buscar código…"
          defaultValue=""
          onChange={(e) => filtrar({ q: e.target.value })}
          className={`${campo2} w-full sm:w-64`}
        />
        <label className="sr-only" htmlFor={`${id}-cat`}>
          Categoría
        </label>
        <select
          id={`${id}-cat`}
          name="categoria"
          defaultValue={inicial.categoria}
          onChange={(e) => filtrar({ categoria: e.target.value })}
          className={`${campo2} w-full sm:w-auto`}
        >
          <option value="">Todas las categorías</option>
          {categorias.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor={`${id}-est`}>
          Estado
        </label>
        <select
          id={`${id}-est`}
          name="estado"
          defaultValue={inicial.estado}
          onChange={(e) =>
            filtrar({
              estado: e.target.value,
              faltaban: new Set(filas.filter((f) => pendientesDe(f).length > 0).map((f) => f.equipoId)),
            })
          }
          className={`${campo2} w-full sm:w-auto`}
        >
          <option value="">Todos los estados</option>
          {ESTADOS.map((e) => (
            <option key={e} value={e}>
              {ETIQUETA_ESTADO[e]}
            </option>
          ))}
          <option value={FALTANTES}>Con datos faltantes</option>
        </select>
      </div>
      {pintando && <PildoraCarga texto="Cargando equipos…" />}

      {visibles.length === 0 ? (
        <p className={`${tarjeta} px-5 py-12 text-center text-sm text-muted`}>Ningún equipo coincide con el filtro.</p>
      ) : (
        categorias.map((c) => {
          const suyas = visibles.filter((f) => f.categoriaId === c.id);
          if (suyas.length === 0) return null;
          const abierta = !cerradas.has(c.id);
          const panel = `${id}-cat-${c.id}`;
          return (
            <section key={c.id} className={`${tarjeta} overflow-hidden`} data-resultados>
              <h2>
                <button
                  type="button"
                  aria-expanded={abierta}
                  aria-controls={panel}
                  onClick={() => alternar(c.id)}
                  className={`flex min-h-11 w-full flex-wrap items-center gap-2 px-5 py-3 text-left text-sm font-semibold hover:bg-surface-2/50 sm:px-6 ${
                    abierta ? "border-b border-border" : ""
                  }`}
                >
                  <span className="size-2 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
                  {c.nombre}
                  <span className="rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[11px] text-muted tabular-nums">
                    {suyas.length}
                  </span>
                  <span className="ml-auto flex items-center gap-2 text-xs font-normal text-muted">
                    <span className="hidden sm:inline">{resumenTexto(suyas)}</span>
                    <IconoAbajo
                      width={16}
                      height={16}
                      aria-hidden
                      className={`transition-transform ${abierta ? "rotate-180" : ""}`}
                    />
                  </span>
                </button>
              </h2>
              <ul id={panel} hidden={!abierta} className="divide-y divide-border">
                {suyas.map((f) => (
                  <FilaCaptura
                    key={f.equipoId}
                    fila={f}
                    reporteId={reporteId}
                    ubicaciones={ubicaciones}
                    puedeCrearUbicacion={puedeCrearUbicacion}
                    onCambio={onCambio}
                    alCrearUbicacion={alCrearUbicacion}
                  />
                ))}
              </ul>
            </section>
          );
        })
      )}
    </section>
  );
}

function filtrarFilas(filas: Fila[], filtro: Filtro) {
  const q = normalizar(filtro.q);
  return filas.filter(
    (f) =>
      (!q || normalizar(f.codigo).includes(q)) &&
      (!filtro.categoria || f.categoriaId === filtro.categoria) &&
      (!filtro.estado ||
        (filtro.estado === FALTANTES ? filtro.faltaban.has(f.equipoId) : f.estado === filtro.estado)),
  );
}

function TituloCategoria({ categoria, n, extra }: { categoria: Categoria; n: number; extra?: string }) {
  return (
    <h2 className="flex flex-wrap items-center gap-2 border-b border-border px-5 py-3 text-sm font-semibold sm:px-6">
      <span className="size-2 rounded-full" style={{ backgroundColor: categoria.color }} aria-hidden="true" />
      {categoria.nombre}
      <span className="rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[11px] text-muted tabular-nums">{n}</span>
      {extra && <span className="ml-auto text-xs font-normal text-muted">{extra}</span>}
    </h2>
  );
}

type Guardado = { tipo: "listo" | "guardando" | "error"; error?: string; errores?: Errores };

const FilaCaptura = memo(function FilaCaptura({
  fila,
  reporteId,
  ubicaciones,
  puedeCrearUbicacion,
  onCambio,
  alCrearUbicacion,
}: {
  fila: Fila;
  reporteId: string;
  ubicaciones: Ubicacion[];
  puedeCrearUbicacion: boolean;
  onCambio: (f: Fila) => void;
  alCrearUbicacion: () => void;
}) {
  const id = useId();
  const [g, setG] = useState<Guardado>({ tipo: "listo" });
  const [otro, setOtro] = useState(false);
  // Lo último que quedó guardado: no se vuelve a enviar lo mismo (salir de un campo sin cambiarlo).
  const ultimo = useRef(JSON.stringify(entradaDe(reporteId, fila, "")));

  async function guardar(f: Fila, ubicacionNueva = "") {
    const entrada = entradaDe(reporteId, f, ubicacionNueva);
    const errores = erroresZod(capturaSchema, entrada);
    if (Object.keys(errores).length > 0) return setG({ tipo: "error", errores });
    const clave = JSON.stringify(entrada);
    if (clave === ultimo.current) return setG({ tipo: "listo" });
    setG({ tipo: "guardando" });
    const r = await guardarEquipoAction(entrada);
    if (r.error || r.errores) return setG({ tipo: "error", error: r.error, errores: r.errores });
    ultimo.current = clave;
    setG({ tipo: "listo" });
    if (ubicacionNueva) alCrearUbicacion();
  }

  const elegirEstado = (e: Estado) => {
    const c = cambiarEstado(capturaDe(fila), e);
    const sig = { ...fila, estado: c.estado, motivo: c.motivo, horasTexto: c.horas === null ? "" : String(c.horas) };
    onCambio(sig);
    void guardar(sig);
  };

  const parado = !esDisponible(fila.estado);
  const pendientes = pendientesDe(fila);
  const sugerido = fila.nuevo ? sugerencia(fila.ubicacionMaestro) : null;
  const enLista = !fila.ubicacionId || ubicaciones.some((u) => u.id === fila.ubicacionId);
  const err = g.errores ?? {};

  return (
    <li
      className={`flex flex-col gap-2.5 border-l-2 px-5 py-3.5 sm:px-6 xl:grid xl:grid-cols-[9rem_minmax(0,24rem)_minmax(0,1fr)_5.5rem_12rem] xl:items-start xl:gap-3 ${
        pendientes.length > 0 ? "border-l-bad bg-bad-soft/40" : "border-l-transparent"
      }`}
    >
      <div className="min-w-0">
        <p className="font-mono text-sm font-semibold">{fila.codigo}</p>
        <p className="truncate text-xs text-muted">{fila.descripcion || fila.categoria}</p>
        {(fila.nuevo || (sugerido && sugerido !== fila.estado)) && (
          <p className="mt-1 flex flex-wrap gap-1">
            {fila.nuevo && <span className={`${pill} bg-primary-soft text-fg`}>Nuevo</span>}
            {sugerido && sugerido !== fila.estado && (
              <span className={`${pill} bg-surface-2 text-muted`}>Sugerido: {ETIQUETA_ESTADO[sugerido]}</span>
            )}
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4" role="group" aria-label={`Estado de ${fila.codigo}`}>
        {ESTADOS.map((e) => {
          const activo = fila.estado === e;
          return (
            <button
              key={e}
              type="button"
              aria-pressed={activo}
              onClick={() => elegirEstado(e)}
              className={`min-h-11 rounded-lg border px-1.5 text-xs font-semibold transition-colors ${
                activo
                  ? `${TONO_ESTADO[e].clase} border-current`
                  : "border-border text-muted hover:border-border-strong hover:text-fg"
              }`}
            >
              {ETIQUETA_ESTADO[e]}
            </button>
          );
        })}
      </div>

      <div className="min-w-0">
        <label htmlFor={`${id}-m`} className="sr-only">
          Motivo de {fila.codigo}
        </label>
        <input
          id={`${id}-m`}
          name="motivo"
          value={fila.motivo}
          maxLength={MOTIVO_MAX}
          placeholder={parado ? "Motivo (obligatorio)" : "Motivo"}
          aria-invalid={!!err.motivo || (parado && !fila.motivo.trim())}
          onChange={(e) => onCambio({ ...fila, motivo: e.target.value })}
          onBlur={() => void guardar(fila)}
          className={campo}
        />
        {err.motivo && <p className="mt-1 text-xs text-bad">{err.motivo}</p>}
      </div>

      <div>
        <label htmlFor={`${id}-h`} className="sr-only">
          Horas inoperativas de {fila.codigo}
        </label>
        <input
          id={`${id}-h`}
          name="horas"
          inputMode="decimal"
          value={fila.horasTexto}
          disabled={!parado}
          placeholder={parado ? "Horas *" : "Horas"}
          aria-invalid={!!err.horas || pendientes.includes("Horas no válidas")}
          onChange={(e) => onCambio({ ...fila, horasTexto: e.target.value })}
          onBlur={() => void guardar(fila)}
          className={`${campo} tabular-nums`}
        />
        {err.horas && <p className="mt-1 text-xs text-bad">{err.horas}</p>}
      </div>

      <div className="min-w-0">
        <label htmlFor={`${id}-u`} className="sr-only">
          Ubicación de {fila.codigo}
        </label>
        {otro ? (
          <input
            id={`${id}-u`}
            autoFocus
            maxLength={UBICACION_MAX}
            placeholder="Nueva ubicación"
            onBlur={(e) => {
              const t = e.target.value.trim();
              setOtro(false);
              if (t) void guardar(fila, t);
            }}
            className={campo}
          />
        ) : (
          <select
            id={`${id}-u`}
            name="ubicacionId"
            defaultValue={fila.ubicacionId ?? ""}
            onChange={(e) => {
              if (e.target.value === OTRO) return setOtro(true);
              const u = ubicaciones.find((x) => x.id === e.target.value);
              const sig = { ...fila, ubicacionId: u?.id ?? null, ubicacion: u?.nombre ?? null };
              onCambio(sig);
              void guardar(sig);
            }}
            className={campo}
          >
            <option value="">Sin ubicación</option>
            {!enLista && <option value={fila.ubicacionId ?? ""}>{fila.ubicacion}</option>}
            {ubicaciones.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
            {puedeCrearUbicacion && <option value={OTRO}>Otra…</option>}
          </select>
        )}
        {err.ubicacionId && <p className="mt-1 text-xs text-bad">{err.ubicacionId}</p>}
        {err.ubicacionNueva && <p className="mt-1 text-xs text-bad">{err.ubicacionNueva}</p>}
      </div>

      {(g.tipo !== "listo" || pendientes.length > 0) && (
        <p className="text-xs xl:col-span-5" aria-live="polite">
          {g.tipo === "guardando" && <span className="text-muted">Guardando…</span>}
          {g.tipo === "error" && g.error && <span className="text-bad">{g.error}</span>}
          {g.tipo !== "guardando" && pendientes.length > 0 && (
            <span className="text-bad">{pendientes.join(" · ")}</span>
          )}
        </p>
      )}
    </li>
  );
});

function entradaDe(reporteId: string, f: Fila, ubicacionNueva: string) {
  return {
    reporteId,
    equipoId: f.equipoId,
    estado: f.estado,
    horas: f.horasTexto,
    motivo: f.motivo,
    ubicacionId: f.ubicacionId ?? "",
    ubicacionNueva,
  };
}

function resumenTexto(filas: Fila[]) {
  const c = conteoDe(filas);
  return ESTADOS.filter((e) => c[e] > 0)
    .map((e) => `${c[e]} ${ETIQUETA_ESTADO[e].toLowerCase()}`)
    .join(" · ");
}

function VistaPrevia({ filas, categorias }: { filas: Fila[]; categorias: Categoria[] }) {
  const grupos = categorias
    .map((c) => ({ c, filas: filas.filter((f) => f.categoriaId === c.id) }))
    .filter((g) => g.filas.length > 0);

  return (
    <div className="flex flex-col gap-6">
      <section className={`${tarjeta} p-5 sm:p-6`}>
        <h2 className="text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">Estado por categoría</h2>
        <ul className="mt-4 flex flex-col gap-3">
          {grupos.map(({ c, filas: suyas }) => (
            <li key={c.id} className="grid grid-cols-[minmax(0,8rem)_1fr_auto] items-center gap-3 text-sm sm:grid-cols-[minmax(0,12rem)_1fr_auto]">
              <span className="flex min-w-0 items-center gap-2">
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: c.color }} aria-hidden="true" />
                <span className="truncate">{c.nombre}</span>
              </span>
              <BarraEstados conteo={conteoDe(suyas)} total={suyas.length} alto="h-2" />
              <span className="font-mono text-[11px] text-muted tabular-nums">{suyas.length}</span>
            </li>
          ))}
        </ul>
        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5">
          {ESTADOS.map((e) => (
            <li key={e} className="flex items-center gap-1.5 text-[11px] text-muted">
              <span className="size-1.5 rounded-full" style={{ backgroundColor: TONO_ESTADO[e].tono }} aria-hidden="true" />
              {ETIQUETA_ESTADO[e]}
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        {grupos.map(({ c, filas: suyas }) => (
          <section key={c.id} className={`${tarjeta} overflow-hidden`} data-resultados>
            <TituloCategoria categoria={c} n={suyas.length} extra={resumenTexto(suyas)} />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-sm">
                <thead className="bg-surface-2/70 text-left">
                  <tr>
                    <th className={th}>Código</th>
                    <th className={th}>Equipo</th>
                    <th className={th}>Estado</th>
                    <th className={`${th} text-right`}>Hrs inop.</th>
                    <th className={th}>Motivo</th>
                    <th className={th}>Ubicación</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {suyas.map((f) => (
                    <tr key={f.equipoId} className="hover:bg-surface-2/50">
                      <td className={`${td} font-mono font-semibold whitespace-nowrap`}>{f.codigo}</td>
                      <td className={`${td} text-muted`}>{f.descripcion || "—"}</td>
                      <td className={td}>
                        <PildoraEstado estado={f.estado} />
                      </td>
                      <td className={`${td} text-right tabular-nums`}>
                        {esDisponible(f.estado) ? "—" : (leerHoras(f.horasTexto) ?? "—")}
                      </td>
                      <td className={td}>{f.motivo || "—"}</td>
                      <td className={td}>{f.ubicacion ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

function Observaciones({ reporteId, inicial, editable }: { reporteId: string; inicial: string | null; editable: boolean }) {
  const id = useId();
  const ultimo = useRef(inicial ?? "");
  const [g, setG] = useState<Guardado>({ tipo: "listo" });

  return (
    <section className={`${tarjeta} p-5 sm:p-6`}>
      <label htmlFor={id} className="text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">
        Observaciones del día
      </label>
      {editable ? (
        <>
          <textarea
            id={id}
            name="observaciones"
            rows={3}
            maxLength={OBSERVACIONES_MAX}
            defaultValue={inicial ?? ""}
            onBlur={async (e) => {
              const texto = e.target.value.trim();
              if (texto === ultimo.current) return;
              setG({ tipo: "guardando" });
              const r = await guardarObservacionesAction({ reporteId, texto });
              if (r.error) return setG({ tipo: "error", error: r.error });
              ultimo.current = texto;
              setG({ tipo: "listo" });
            }}
            className={`${campo} mt-2`}
          />
          <p className="mt-1 text-xs" aria-live="polite">
            {g.tipo === "guardando" && <span className="text-muted">Guardando…</span>}
            {g.tipo === "error" && <span className="text-bad">{g.error}</span>}
          </p>
        </>
      ) : (
        <p id={id} className="mt-2 text-sm whitespace-pre-line text-muted">
          {inicial || "Sin observaciones."}
        </p>
      )}
    </section>
  );
}

function Auditoria({ eventos }: { eventos: EventoAuditoria[] }) {
  return (
    <section className={`${tarjeta} overflow-hidden`}>
      <h2 className="border-b border-border px-5 py-3 text-sm font-semibold sm:px-6">Auditoría</h2>
      <ul className="divide-y divide-border">
        {eventos.map((x, i) => {
          const cambios = x.accion === "RECIERRE" ? diferencias(x.antes, x.despues, x.codigos) : [];
          return (
            <li key={i} className="flex flex-col gap-1.5 px-5 py-4 text-sm sm:px-6">
              <p className="flex flex-wrap items-center gap-2">
                <span className={`${pill} ${x.accion === "REAPERTURA" ? "bg-warn-soft text-warn" : "bg-ok-soft text-ok"}`}>
                  {x.accion === "REAPERTURA" ? "Reapertura" : "Recierre"}
                </span>
                <span className="font-semibold">{x.persona}</span>
                <span className="text-muted">{formatoFechaHora(x.creadoEn)}</span>
              </p>
              {x.motivo && <p>Motivo: {x.motivo}</p>}
              {x.accion === "RECIERRE" &&
                (cambios.length === 0 ? (
                  <p className="text-muted">Sin cambios en los equipos.</p>
                ) : (
                  <ul className="flex flex-col gap-0.5 text-muted">
                    {cambios.map((c) => (
                      <li key={`${c.codigo}-${c.tipo}`}>
                        <span className="font-mono font-semibold text-fg">{c.codigo}</span>{" "}
                        {c.tipo === "nuevo" ? `nuevo (${c.detalle.join("")})` : c.tipo === "retirado" ? "retirado" : c.detalle.join(" · ")}
                      </li>
                    ))}
                  </ul>
                ))}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
