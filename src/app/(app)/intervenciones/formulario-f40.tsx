"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  CAUSAS_RAIZ,
  ETAPAS_FOTO,
  MAX_MATERIALES,
  MAX_TAREAS,
  TIPOS_PARADA,
  vbSchema,
} from "@/modules/intervenciones/application/esquemas";
import {
  ESTADOS_FINALES,
  type IntervencionDetalle,
  type OpcionesIntervencion,
} from "@/modules/intervenciones/application/repositorios";
import {
  ahoraEn,
  duracionHoras,
  esFechaHora,
} from "@/modules/intervenciones/domain/duracion";
import {
  ESQUEMAS_F40,
  errorHorometroFin,
  leerF40Modo,
} from "@/modules/intervenciones/application/leer-f40";
import { MAX_FOTOS_INTERVENCION } from "@/modules/intervenciones/domain/revision-intervencion";
import {
  RESPONSABLES_DEMORA,
  RESPONSABLES_PARADA,
} from "@/modules/intervenciones/domain/responsables";
import { Campo } from "@/shared/ui/campo";
import { comprimirImagen } from "@/shared/ui/comprimir-imagen";
import { boton, campo, etiqueta } from "@/shared/ui/estilos";
import { PieFormulario, useModal } from "@/shared/ui/formulario-modal";
import { erroresZod, useFormulario } from "@/shared/ui/use-formulario";
import { IconoMas } from "@/shared/ui/iconos";
import { Modal } from "@/shared/ui/modal";
import { intervencionesCache } from "@/modules/intervenciones/ui/intervenciones-cache";

// Toda escritura deja vieja la lista (React Query). `refrescar`: además vuelve a pintar la página del
// servidor (detalle, OT); la lista no lo necesita, se actualiza sola al invalidarse.
const INVALIDA = [intervencionesCache.todo];
import { Clave } from "../trabajos/modales-trabajo";
import { pdfVistaPrevia, precargarLogoPdf } from "./vista-previa-pdf";
import {
  cerrarAction,
  cerrarOtAction,
  editarAction,
  eliminarAction,
  registrarAction,
  vbAction,
  type EstadoIntervencion,
} from "./actions";

export type Yo = { rol: string | null; personaId: string | null };
type Modo = "registrar" | "cerrar" | "editar" | "ot";
export type BacklogOt = { id: string; codigo: string; equipo: string };

const EXTERNO = "__externo__";
const nf = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });
const TIPO: Record<(typeof TIPOS_PARADA)[number], string> = {
  PLANIFICADA: "Planificada",
  NO_PLANIFICADA: "No planificada",
  OTROS: "Otros",
};
const ETAPA: Record<(typeof ETAPAS_FOTO)[number], string> = {
  ANTES: "Antes",
  DURANTE: "Durante",
  DESPUES: "Después",
};

const TITULO: Record<Modo, string> = {
  registrar: "Registro de intervención",
  cerrar: "Registro de intervención",
  editar: "Registro de intervención",
  ot: "Registro de intervención · cierre de OT",
};

// Cada foto viaja con su etapa y descripción; las ranuras sin archivo se descartan y las fotos se
// reducen (en paralelo). Corre después de validar: si algo falla, no se procesa ninguna foto.
async function conFotosF40(fd: FormData) {
  const archivos = fd.getAll("fotos");
  const etapas = fd.getAll("fotoEtapa");
  const descripciones = fd.getAll("fotoDescripcion");
  for (const c of ["fotos", "fotoEtapa", "fotoDescripcion"]) fd.delete(c);
  const llenas = archivos.flatMap((f, i) =>
    f instanceof File && f.size > 0 ? [{ f, i }] : [],
  );
  const reducidas = await Promise.all(
    llenas.map(({ f }) => comprimirImagen(f)),
  );
  llenas.forEach(({ i }, k) => {
    fd.append("fotos", reducidas[k]);
    fd.append("fotoEtapa", String(etapas[i] ?? "DESPUES"));
    fd.append("fotoDescripcion", String(descripciones[i] ?? ""));
  });
  return fd;
}

const json = <T,>(v: string | undefined, porDefecto: T): T => {
  try {
    return v ? (JSON.parse(v) as T) : porDefecto;
  } catch {
    return porDefecto;
  }
};

// En PC (lg) las secciones van de a dos columnas; las que llevan tablas o filas largas ocupan todo el ancho.
function Seccion({
  n,
  titulo,
  completa,
  children,
}: {
  n: string;
  titulo: string;
  completa?: boolean;
  children: ReactNode;
}) {
  return (
    <fieldset
      className={`grid min-w-0 content-start gap-4 rounded-xl border border-border p-4 sm:grid-cols-2 ${completa ? "lg:col-span-2" : ""}`}
    >
      <legend className="flex items-center gap-2 px-1 text-xs font-semibold tracking-[0.08em] text-muted uppercase">
        <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-primary-soft px-1.5 text-[11px] whitespace-nowrap text-fg">
          {n}
        </span>
        {titulo}
      </legend>
      {children}
    </fieldset>
  );
}

export function ModalF40({
  modo,
  opciones,
  intervencion,
  backlog,
  ahora,
  yo,
  refrescar = true,
}: {
  modo: Modo;
  opciones: OpcionesIntervencion;
  intervencion?: IntervencionDetalle;
  backlog?: BacklogOt;
  ahora: string;
  yo: Yo;
  refrescar?: boolean;
}) {
  const m = useModal();
  // La hora que trae la página es la de cuando se cargó (puede ser de ayer si la pestaña quedó
  // abierta): al abrir el formulario se toma la hora actual de Perú. El servidor vuelve a revisarla.
  const [ahoraAlAbrir, setAhoraAlAbrir] = useState(ahora);
  const abrir = () => {
    const actual = ahoraEn("America/Lima");
    setAhoraAlAbrir(actual > ahora ? actual : ahora);
    m.abrir();
  };
  const texto = {
    registrar: "Intervención",
    cerrar: "Cerrar parada",
    editar: "Editar",
    ot: "Cerrar con reporte F-40",
  }[modo];
  return (
    <>
      <button
        type="button"
        onClick={abrir}
        className={modo === "editar" ? boton.secundario : boton.primario}
      >
        {modo === "registrar" && <IconoMas width={18} height={18} />}
        {texto}
      </button>
      <Modal
        abierto={m.abierto}
        onCerrar={m.cerrar}
        ancho
        confirmarSalida
        titulo={TITULO[modo]}
      >
        <FormF40
          key={m.vez}
          modo={modo}
          opciones={opciones}
          intervencion={intervencion}
          backlog={backlog}
          ahora={ahoraAlAbrir}
          yo={yo}
          refrescar={refrescar}
          onCerrar={m.cerrar}
        />
      </Modal>
    </>
  );
}

function FormF40({
  modo,
  opciones,
  intervencion: p,
  backlog,
  ahora,
  yo,
  refrescar,
  onCerrar,
}: {
  modo: Modo;
  opciones: OpcionesIntervencion;
  intervencion?: IntervencionDetalle;
  backlog?: BacklogOt;
  ahora: string;
  yo: Yo;
  refrescar: boolean;
  onCerrar: () => void;
}) {
  const accion = {
    registrar: registrarAction,
    cerrar: cerrarAction,
    editar: editarAction,
    ot: cerrarOtAction,
  }[modo];
  // Registrar y cerrar OT piden también la parada y el responsable (no hay una intervención abierta antes).
  const nueva = modo === "registrar" || modo === "ot";
  // Equipo del formulario: el de la intervención, el del backlog (OT) o el elegido (registrar).
  const equipoDe = (id: string) =>
    opciones.equipos.find(
      (x) =>
        x.id === (p?.equipoId ?? id) ||
        (!!backlog && x.codigo === backlog.equipo),
    );
  // Mismas reglas que el servidor: el esquema Zod del modo, más la del horómetro (necesita el medidor del equipo).
  const validar = (fd: FormData) => {
    const { objeto } = leerF40Modo(fd, modo);
    const errores = erroresZod(ESQUEMAS_F40[modo], objeto);
    const horometro = errorHorometroFin(
      p?.horometroInicio ?? String(fd.get("horometroInicio") ?? ""),
      String(fd.get("horometroFin") ?? ""),
      equipoDe(String(fd.get("equipoId") ?? ""))?.tipoMedidor,
    );
    if (horometro && !errores.horometroFin) errores.horometroFin = horometro;
    return errores;
  };
  const f = useFormulario<EstadoIntervencion>({
    accion,
    onListo: onCerrar,
    refrescar,
    invalidar: INVALIDA,
    validar,
    preparar: conFotosF40,
    // 4 y 6: el error de la diferencia (mínimo 1, máximo 24 en horas) sale mientras se escribe.
    alInstante: ["horometroInicio", "horometroFin"],
  });
  const { estado, pendiente } = f;
  const e = f.errores;
  const tecnico = yo.rol === "TECNICO";
  const editando = modo === "editar" && p;
  // Valores: los devueltos tras un error, o los guardados (editar), o los de la parada abierta.
  const v: Record<string, string> = estado.valores ?? {
    equipoId: "",
    inicio: ahora,
    horometroInicio: "",
    responsableId: tecnico ? (yo.personaId ?? "") : "",
    responsableExterno: "",
    fin: editando ? (p.fin ?? ahora) : ahora,
    horometroFin: p ? String(p.horometroFin ?? p.horometroInicio) : "",
    horasReales:
      editando && p.horasReales !== null ? String(p.horasReales) : "",
    tipoParada: p?.tipoParada ?? "NO_PLANIFICADA",
    motivoId: p?.motivoId ?? "",
    motivoOtro: p?.motivoOtro ?? "",
    turno: p?.turno ?? "DIA",
    lugar: p?.lugar ?? "",
    frente: p?.frente ?? "",
    areaParada: p?.areaParada ?? "",
    areaParadaOtro: p?.areaParadaOtro ?? "",
    areaDemora: p?.areaDemora ?? "",
    areaDemoraOtro: p?.areaDemoraOtro ?? "",
    supervisorId: p?.supervisorId ?? "",
    sistemaOtro: p?.sistemas.find((s) => s.sistemaId === null)?.nombre ?? "",
    observaciones: p?.observaciones ?? "",
    sistemas: JSON.stringify(
      p?.sistemas.flatMap((s) => (s.sistemaId ? [s.sistemaId] : [])) ?? [],
    ),
    tareas: JSON.stringify(
      p?.tareas.map((t) => ({ descripcion: t.descripcion })) ?? [],
    ),
    materiales: JSON.stringify(
      p?.materiales.map((x) => ({
        material: x.material,
        cantidad: x.cantidad ?? "",
        unidad: x.unidad ?? "",
        observacion: x.observacion ?? "",
      })) ?? [],
    ),
  };
  const sistemasMarcados = new Set(json<string[]>(v.sistemas, []));
  // Los <select> van con defaultValue (no value): con value, React reescribe la opción elegida en cada
  // render (cada blur/validación) y en el celular (iOS) la lista nativa abierta queda trabada.
  const [equipoId, setEquipoId] = useState(v.equipoId);
  const [flota, setFlota] = useState(
    opciones.equipos.find((x) => x.id === v.equipoId)?.categoria ?? "",
  );
  const [motivoId, setMotivoId] = useState(v.motivoId);
  const [tipoParada, setTipoParada] = useState(v.tipoParada);
  const [inicio, setInicio] = useState(v.inicio);
  const [fin, setFin] = useState(v.fin);
  const [horas, setHoras] = useState(v.horasReales);
  // Mientras el usuario no escriba el tiempo real, se toma el de las fechas.
  const [horasAMano, setHorasAMano] = useState(v.horasReales !== "");
  const [externo, setExterno] = useState(!!v.responsableExterno);
  const [supervisorId, setSupervisorId] = useState(v.supervisorId);
  const [tareas, setTareas] = useState(() => {
    const t = json<{ descripcion: string }[]>(v.tareas, []);
    return t.length ? t : [{ descripcion: "" }];
  });
  const [materiales, setMateriales] = useState(() => {
    const x = json<
      {
        material: string;
        cantidad: string;
        unidad: string;
        observacion: string;
      }[]
    >(v.materiales, []);
    return x.length
      ? x
      : [{ material: "", cantidad: "", unidad: "", observacion: "" }];
  });
  const [ranuras, setRanuras] = useState(1);
  const [areaParada, setAreaParada] = useState(v.areaParada);
  const [areaDemora, setAreaDemora] = useState(v.areaDemora);
  // «Generar backlog» aparece cuando hay observaciones (por ahora es solo maqueta: no se envía).
  const [hayObservaciones, setHayObservaciones] = useState(
    v.observaciones.trim() !== "",
  );
  // 19. Sin marcar, no se piden fotos; al editar, sale marcado si ya tiene fotos.
  const [conFotos, setConFotos] = useState((p?.fotos.length ?? 0) > 0);
  const [pendientes, setPendientes] = useState(() => {
    const x = json<string[]>(v.pendientes, []);
    return x.length ? x : [""];
  });

  const desde = p?.inicio ?? inicio;
  const total =
    esFechaHora(desde) && esFechaHora(fin) ? duracionHoras(desde, fin) : null;
  const horasMostradas = horasAMano
    ? horas
    : total !== null && total > 0
      ? String(total)
      : "";
  const motivo = opciones.motivos.find((x) => x.id === motivoId);
  const flotas = [...new Set(opciones.equipos.map((x) => x.categoria))].sort();
  const restantesFotos = MAX_FOTOS_INTERVENCION - (p?.fotos.length ?? 0);
  const supervisor = opciones.supervisores.find((x) => x.id === supervisorId);
  const supervisorSinFirma = supervisor && !supervisor.tieneFirma;

  // «Previsualizar PDF» se habilita cuando el formulario pasa la validación (sin mostrar errores aún).
  const form = f.ref;
  const [completo, setCompleto] = useState(false);
  const revisar = () => {
    const el = form.current;
    if (el) setCompleto(Object.keys(validar(new FormData(el))).length === 0);
  };
  // Tras cada render (filas que se agregan o quitan, motivo que muestra otros campos), ya pintado.
  useEffect(() => {
    const id = requestAnimationFrame(revisar);
    return () => cancelAnimationFrame(id);
  });
  // La vista previa lleva la firma propia y el logo: se piden al abrir el formulario, no al hacer clic.
  useEffect(() => {
    precargarLogoPdf();
  }, [yo.personaId]);

  // Vista previa: se arma en el navegador (sin guardar ni enviar nada) y se abre en otra pestaña.
  const [previa, setPrevia] = useState<{ generando?: boolean; error?: string }>(
    {},
  );
  async function previsualizar() {
    const f = form.current;
    if (!f) return;
    // La pestaña se abre ya, en el clic: abierta después de generar, el navegador la bloquearía.
    const ventana = window.open("", "_blank");
    if (ventana) {
      ventana.document.title = "Vista previa F-40";
      ventana.document.body.textContent =
        "Generando vista previa del reporte F-40…";
    }
    setPrevia({ generando: true });
    const r = await pdfVistaPrevia(f, {
      opciones,
      intervencion: p,
      equipoOt: backlog?.equipo,
      personaId: yo.personaId,
      ahora,
    });
    if ("error" in r) {
      ventana?.close();
      setPrevia({ error: r.error });
      return;
    }
    const url = URL.createObjectURL(
      new Blob([r.pdf as BlobPart], { type: "application/pdf" }),
    );
    if (ventana) ventana.location.href = url;
    else {
      // Ventanas emergentes bloqueadas: se descarga.
      const a = document.createElement("a");
      a.href = url;
      a.download = "vista-previa-F40.pdf";
      a.click();
    }
    // La otra pestaña ya lo cargó; se libera la memoria.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setPrevia({});
  }

  return (
    <form
      {...f.form}
      onInput={(ev: FormEvent<HTMLFormElement>) => {
        f.form.onInput(ev);
        revisar();
      }}
      onChange={(ev: FormEvent<HTMLFormElement>) => {
        f.form.onChange(ev);
        revisar();
      }}
    >
      <Clave />
      {p && <input type="hidden" name="intervencionId" value={p.id} />}
      {editando && <input type="hidden" name="version" value={p.version} />}
      {p?.vbEstado === "OBSERVADO" && (
        <p className="mx-6 mt-6 rounded-lg border border-bad/40 bg-bad-soft px-4 py-3 text-sm">
          <strong className="font-semibold">Observado:</strong> {p.vbNota}.
          Corrige y guarda: vuelve a validación.
        </p>
      )}
      {backlog && <input type="hidden" name="backlogId" value={backlog.id} />}
      <div className="grid gap-4 p-4 sm:gap-5 sm:p-6 lg:grid-cols-2">
        <Seccion n="1–2" titulo="Identificación del equipo">
          {p && (
            <p className="text-sm sm:col-span-2">
              N° de reporte:{" "}
              <span className="font-mono font-semibold">{p.codigo}</span>
            </p>
          )}
          {modo === "ot" ? (
            <p className="text-sm sm:col-span-2">
              <span className="font-mono font-semibold">{backlog?.equipo}</span>{" "}
              · cierra el backlog{" "}
              <span className="font-mono">{backlog?.codigo}</span>
            </p>
          ) : modo === "registrar" ? (
            <>
              <Campo
                id="flota"
                label="Flota"
                ayuda="Elige la flota para ver solo sus códigos."
              >
                <select
                  id="flota"
                  defaultValue={flota}
                  onChange={(ev) => setFlota(ev.currentTarget.value)}
                  className={campo}
                >
                  <option value="">Todas</option>
                  {flotas.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </Campo>
              <Campo id="equipoId" label="Código" error={e.equipoId}>
                <select
                  id="equipoId"
                  name="equipoId"
                  defaultValue={equipoId}
                  required
                  onChange={(ev) => setEquipoId(ev.currentTarget.value)}
                  className={campo}
                >
                  <option value="">Elige…</option>
                  {opciones.equipos
                    .filter(
                      (x) => x.movilizado && (!flota || x.categoria === flota),
                    )
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.codigo} · {x.categoria}
                      </option>
                    ))}
                </select>
              </Campo>
            </>
          ) : (
            <p className="text-sm sm:col-span-2">
              <span className="font-mono font-semibold">{p?.equipo}</span>
            </p>
          )}
        </Seccion>

        <Seccion n="3–6" titulo="Inicio y fin de la intervención">
          {nueva ? (
            <>
              <Campo
                id="inicio"
                label="3. Fecha y hora de parada"
                error={e.inicio}
              >
                <input
                  id="inicio"
                  name="inicio"
                  type="datetime-local"
                  max={ahora}
                  required
                  value={inicio}
                  onChange={(ev) => setInicio(ev.currentTarget.value)}
                  className={campo}
                />
              </Campo>
              <Campo
                id="horometroInicio"
                label="4. Horómetro o km (parada)"
                error={e.horometroInicio}
                ayuda={(() => {
                  const eq = opciones.equipos.find(
                    (x) => x.id === equipoId || x.codigo === backlog?.equipo,
                  );
                  return eq
                    ? `Actual del equipo: ${nf.format(eq.horometro)}`
                    : undefined;
                })()}
              >
                <input
                  id="horometroInicio"
                  name="horometroInicio"
                  required
                  inputMode="decimal"
                  defaultValue={v.horometroInicio}
                  className={`${campo} tabular-nums`}
                />
              </Campo>
            </>
          ) : (
            <p className="text-sm text-muted sm:col-span-2">
              Parada:{" "}
              <span className="font-mono">{p?.inicio.replace("T", " ")}</span> ·
              horómetro{" "}
              <span className="font-mono">
                {nf.format(p?.horometroInicio ?? 0)}
              </span>
            </p>
          )}
          <Campo id="fin" label="5. Fecha y hora de salida" error={e.fin}>
            <input
              id="fin"
              name="fin"
              type="datetime-local"
              min={desde}
              max={ahora}
              required
              value={fin}
              onChange={(ev) => setFin(ev.currentTarget.value)}
              className={campo}
            />
          </Campo>
          <Campo
            id="horometroFin"
            label="6. Horómetro o km (salida)"
            error={e.horometroFin}
          >
            <input
              id="horometroFin"
              name="horometroFin"
              required
              inputMode="decimal"
              defaultValue={v.horometroFin}
              className={`${campo} tabular-nums`}
            />
          </Campo>
        </Seccion>

        <Seccion n="7–9" titulo="Clasificación">
          <Campo id="tipoParada" label="7. Tipo de parada" error={e.tipoParada}>
            <div className="flex flex-wrap gap-3 pt-1">
              {TIPOS_PARADA.map((t) => (
                <label key={t} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="radio"
                    name="tipoParada"
                    value={t}
                    checked={tipoParada === t}
                    onChange={() => setTipoParada(t)}
                  />
                  {TIPO[t]}
                </label>
              ))}
            </div>
          </Campo>
          <Campo id="motivoId" label="8. Motivo de parada" error={e.motivoId}>
            <select
              id="motivoId"
              name="motivoId"
              required
              defaultValue={motivoId}
              onChange={(ev) => {
                const id = ev.currentTarget.value;
                setMotivoId(id);
                const mo = opciones.motivos.find((x) => x.id === id);
                // MCI siempre no planificada; el resto, planificada (se puede cambiar).
                if (mo)
                  setTipoParada(
                    mo.esPlanificado ? "PLANIFICADA" : "NO_PLANIFICADA",
                  );
              }}
              className={campo}
            >
              <option value="">Elige…</option>
              {opciones.motivos.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.codigo} — {x.nombre}
                </option>
              ))}
            </select>
          </Campo>
          {motivo?.codigo === "OTROS" && (
            <Campo
              id="motivoOtro"
              label="Otro motivo"
              error={e.motivoOtro}
              ancho
            >
              <input
                id="motivoOtro"
                name="motivoOtro"
                required
                maxLength={120}
                defaultValue={v.motivoOtro}
                className={campo}
              />
            </Campo>
          )}
          {motivo?.codigo === "ENGRASE" && (
            <div className="grid gap-3 rounded-lg border border-ok/40 bg-ok-soft p-3 sm:col-span-2 sm:grid-cols-2">
              <p className="text-xs text-muted sm:col-span-2">
                Se registra también en el Control diario de engrase (fecha y
                horómetro de la parada, engrasó el responsable). Si ya se
                registró, no se crea otro.
              </p>
              <Campo
                id="engraseGrasaId"
                label="Tipo de grasa"
                error={e.engrase}
              >
                <select
                  id="engraseGrasaId"
                  name="engraseGrasaId"
                  required
                  defaultValue={v.engraseGrasaId ?? ""}
                  className={campo}
                >
                  <option value="">Elige…</option>
                  {opciones.tiposGrasa.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nombre}
                    </option>
                  ))}
                </select>
              </Campo>
              <label className="flex items-center gap-2 self-end pb-2.5 text-sm">
                <input type="checkbox" name="engraseCompleto" defaultChecked />
                Se engrasaron todos los puntos
              </label>
              <Campo
                id="engraseObs"
                label="Observación del engrase"
                opcional
                ancho
                ayuda="Obligatoria si faltó algún punto."
              >
                <input
                  id="engraseObs"
                  name="engraseObs"
                  maxLength={300}
                  className={campo}
                />
              </Campo>
            </div>
          )}
          <Campo
            id="sistemas"
            label="9. Sistema (puedes marcar varios)"
            error={e.sistemas}
            ancho
          >
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-1 sm:grid-cols-3">
              {opciones.sistemas.map((s) => (
                <label key={s.id} className="flex items-center gap-1.5 text-sm">
                  <input
                    type="checkbox"
                    name="sistemas"
                    value={s.id}
                    defaultChecked={sistemasMarcados.has(s.id)}
                  />
                  {s.nombre}
                </label>
              ))}
            </div>
          </Campo>
          <Campo
            id="sistemaOtro"
            label="Otro sistema / componente"
            opcional
            ancho
            error={e.sistemaOtro}
          >
            <input
              id="sistemaOtro"
              name="sistemaOtro"
              maxLength={120}
              defaultValue={v.sistemaOtro}
              className={campo}
            />
          </Campo>
        </Seccion>

        <Seccion n="10–14" titulo="Tiempos y responsables">
          <Campo
            id="horasReales"
            label="10. Tiempo real de la intervención (h)"
            error={e.horasReales}
            ayuda={
              total !== null && total > 0
                ? `Fuera de servicio según las fechas: ${nf.format(total)} h${
                    horasMostradas && Number(horasMostradas) < total
                      ? ` · demora ${nf.format(Math.round((total - Number(horasMostradas)) * 100) / 100)} h`
                      : ""
                  }`
                : undefined
            }
          >
            <input
              id="horasReales"
              name="horasReales"
              required
              inputMode="decimal"
              value={horasMostradas}
              onChange={(ev) => {
                setHorasAMano(true);
                setHoras(ev.currentTarget.value);
              }}
              className={`${campo} tabular-nums`}
            />
          </Campo>
          <Campo id="turno" label="Turno">
            <select
              id="turno"
              name="turno"
              defaultValue={v.turno}
              className={campo}
            >
              <option value="DIA">Día</option>
              <option value="NOCHE">Noche</option>
            </select>
          </Campo>
          <Campo id="lugar" label="11. Lugar de intervención" error={e.lugar}>
            <input
              id="lugar"
              name="lugar"
              required
              maxLength={120}
              defaultValue={v.lugar}
              className={campo}
            />
          </Campo>
          <SelectorResponsable
            id="areaParada"
            label="12. Responsable de la parada"
            otro="Otro responsable de la parada"
            opciones={RESPONSABLES_PARADA}
            valor={areaParada}
            onCambio={setAreaParada}
            valorOtro={v.areaParadaOtro}
            error={e.areaParada}
            errorOtro={e.areaParadaOtro}
          />
          <SelectorResponsable
            id="areaDemora"
            label="13. Responsable de la demora"
            otro="Otro responsable de la demora"
            opciones={RESPONSABLES_DEMORA}
            valor={areaDemora}
            onCambio={setAreaDemora}
            valorOtro={v.areaDemoraOtro}
            error={e.areaDemora}
            errorOtro={e.areaDemoraOtro}
          />
          <Campo
            id="frente"
            label="14. Proyecto / frente de trabajo"
            error={e.frente}
          >
            <input
              id="frente"
              name="frente"
              required
              maxLength={120}
              defaultValue={v.frente}
              className={campo}
            />
          </Campo>
        </Seccion>

        <Seccion
          n="15"
          completa
          titulo={`Tareas realizadas (hasta ${MAX_TAREAS})`}
        >
          <div className="flex flex-col gap-2 sm:col-span-2">
            {tareas.map((t, i) => (
              <div key={i} className="grid grid-cols-[1fr_auto] gap-2">
                <input
                  name="tareaDescripcion"
                  aria-label={`Tarea ${i + 1}`}
                  placeholder={`Tarea ${i + 1}`}
                  maxLength={500}
                  defaultValue={t.descripcion}
                  className={campo}
                />
                <button
                  type="button"
                  disabled={tareas.length === 1}
                  onClick={() => setTareas((x) => x.filter((_, k) => k !== i))}
                  className={boton.fantasma}
                >
                  Quitar
                </button>
              </div>
            ))}
            {e.tareas && (
              <p data-error role="alert" className="text-sm text-bad">
                {e.tareas}
              </p>
            )}
            {tareas.length < MAX_TAREAS && (
              <button
                type="button"
                onClick={() => setTareas((x) => [...x, { descripcion: "" }])}
                className={`${boton.secundario} self-start`}
              >
                + Agregar fila
              </button>
            )}
          </div>
        </Seccion>

        <Seccion n="16" completa titulo="Observaciones generales">
          <Campo
            id="observaciones"
            label="16. Observaciones generales"
            opcional
            ancho
            error={e.observaciones}
          >
            <textarea
              id="observaciones"
              name="observaciones"
              rows={3}
              maxLength={3000}
              defaultValue={v.observaciones}
              onChange={(ev) =>
                setHayObservaciones(ev.currentTarget.value.trim() !== "")
              }
              className={campo}
            />
          </Campo>
          {hayObservaciones && (
            // Maqueta: todavía no hace nada (sin name, no se envía).
            <label className="animar-aparecer flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" />
              Generar backlog
              <span className="text-xs text-muted">(próximamente)</span>
            </label>
          )}
        </Seccion>

        <Seccion
          n="17"
          completa
          titulo={`Materiales y/o repuestos (hasta ${MAX_MATERIALES})`}
        >
          <div className="flex flex-col gap-2 sm:col-span-2">
            {materiales.map((x, i) => (
              <div
                key={i}
                className="grid grid-cols-2 gap-2 rounded-lg border border-border p-2 sm:grid-cols-[1fr_5rem_5rem_1fr_auto] sm:border-0 sm:p-0"
              >
                <input
                  name="material"
                  aria-label={`Material ${i + 1}`}
                  placeholder="Material / repuesto"
                  maxLength={200}
                  defaultValue={x.material}
                  className={`${campo} col-span-2 sm:col-span-1`}
                />
                <input
                  name="materialCantidad"
                  aria-label={`Cantidad ${i + 1}`}
                  placeholder="Cant."
                  inputMode="decimal"
                  defaultValue={x.cantidad}
                  className={`${campo} tabular-nums`}
                />
                <input
                  name="materialUnidad"
                  aria-label={`Unidad ${i + 1}`}
                  placeholder="Und"
                  maxLength={20}
                  defaultValue={x.unidad}
                  className={campo}
                />
                <input
                  name="materialObs"
                  aria-label={`Observación ${i + 1}`}
                  placeholder="Observaciones"
                  maxLength={200}
                  defaultValue={x.observacion}
                  className={`${campo} col-span-2 sm:col-span-1`}
                />
                <button
                  type="button"
                  onClick={() =>
                    setMateriales((m) => m.filter((_, k) => k !== i))
                  }
                  className={`${boton.fantasma} col-span-2 justify-self-end sm:col-span-1`}
                >
                  Quitar
                </button>
              </div>
            ))}
            {e.materiales && (
              <p data-error role="alert" className="text-sm text-bad">
                {e.materiales}
              </p>
            )}
            {materiales.length < MAX_MATERIALES && (
              <button
                type="button"
                onClick={() =>
                  setMateriales((m) => [
                    ...m,
                    { material: "", cantidad: "", unidad: "", observacion: "" },
                  ])
                }
                className={`${boton.secundario} self-start`}
              >
                + Agregar fila
              </button>
            )}
          </div>
        </Seccion>

        {modo === "ot" && (
          <Seccion n="20" completa titulo="Análisis de falla y cierre de la OT">
            <Campo
              id="sintoma"
              label="Síntoma / falla reportada"
              ancho
              error={e.sintoma}
              ayuda="Obligatorio en MCI y MCP."
            >
              <textarea
                id="sintoma"
                name="sintoma"
                rows={2}
                maxLength={2000}
                defaultValue={v.sintoma}
                className={campo}
              />
            </Campo>
            <Campo
              id="componente"
              label="Componente"
              opcional
              error={e.componente}
            >
              <input
                id="componente"
                name="componente"
                maxLength={120}
                defaultValue={v.componente}
                className={campo}
              />
            </Campo>
            <Campo
              id="modoFalla"
              label="Modo de falla"
              opcional
              error={e.modoFalla}
            >
              <input
                id="modoFalla"
                name="modoFalla"
                maxLength={200}
                defaultValue={v.modoFalla}
                className={campo}
              />
            </Campo>
            <Campo
              id="causas"
              label="Causa raíz (marca una o varias)"
              ancho
              error={e.causas}
              ayuda="Obligatoria en MCI y MCP."
            >
              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-1 sm:grid-cols-4">
                {CAUSAS_RAIZ.map((c) => (
                  <label key={c} className="flex items-center gap-1.5 text-sm">
                    <input type="checkbox" name="causas" value={c} />
                    {c}
                  </label>
                ))}
              </div>
            </Campo>
            <Campo
              id="causaOtra"
              label="Otra causa"
              opcional
              error={e.causaOtra}
            >
              <input
                id="causaOtra"
                name="causaOtra"
                maxLength={60}
                defaultValue={v.causaOtra}
                className={campo}
              />
            </Campo>
            <Campo
              id="estadoFinal"
              label="Estado final del equipo"
              error={e.estadoFinal}
            >
              <select
                id="estadoFinal"
                name="estadoFinal"
                defaultValue={v.estadoFinal ?? "OPERATIVO"}
                className={campo}
              >
                {Object.entries(ESTADOS_FINALES).map(([k, t]) => (
                  <option key={k} value={k}>
                    {t}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo
              id="accion"
              label="Acción para evitar recurrencia"
              opcional
              ancho
              error={e.accion}
            >
              <textarea
                id="accion"
                name="accion"
                rows={2}
                maxLength={1000}
                defaultValue={v.accion}
                className={campo}
              />
            </Campo>
            <Campo
              id="proxHorometro"
              label="Próximo mantenimiento (horómetro)"
              opcional
              error={e.proxHorometro}
            >
              <input
                id="proxHorometro"
                name="proxHorometro"
                inputMode="decimal"
                defaultValue={v.proxHorometro}
                className={`${campo} tabular-nums`}
              />
            </Campo>
            <Campo
              id="proxTipo"
              label="Próximo mantenimiento (tipo)"
              opcional
              error={e.proxTipo}
            >
              <input
                id="proxTipo"
                name="proxTipo"
                maxLength={40}
                placeholder="PM2"
                defaultValue={v.proxTipo}
                className={campo}
              />
            </Campo>
            <div className="flex flex-col gap-2 sm:col-span-2">
              <span className="text-[13px] font-semibold">Pendientes</span>
              {pendientes.map((x, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    name="pendiente"
                    aria-label={`Pendiente ${i + 1}`}
                    maxLength={500}
                    defaultValue={x}
                    className={campo}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setPendientes((l) => l.filter((_, k) => k !== i))
                    }
                    className={boton.fantasma}
                  >
                    Quitar
                  </button>
                </div>
              ))}
              {e.pendientes && (
                <p data-error role="alert" className="text-sm text-bad">
                  {e.pendientes}
                </p>
              )}
              {pendientes.length < 10 && (
                <button
                  type="button"
                  onClick={() => setPendientes((l) => [...l, ""])}
                  className={`${boton.secundario} self-start`}
                >
                  + Agregar pendiente
                </button>
              )}
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="generarBacklogs" defaultChecked />
                Generar un backlog por cada pendiente
              </label>
            </div>
          </Seccion>
        )}

        <Seccion n="18" titulo="Firmas · Elaborado por y V°B°">
          {nueva ? (
            tecnico ? (
              <>
                <input
                  type="hidden"
                  name="responsableId"
                  value={yo.personaId ?? ""}
                />
                <p className="text-sm text-muted sm:col-span-2">
                  Elaborado por: tú (técnico responsable).
                </p>
              </>
            ) : (
              <>
                <Campo
                  id="responsableId"
                  label="Elaborado por (responsable)"
                  error={externo ? undefined : e.responsableExterno}
                >
                  <select
                    id="responsableId"
                    name={externo ? undefined : "responsableId"}
                    required
                    defaultValue={
                      v.responsableExterno ? EXTERNO : v.responsableId
                    }
                    onChange={(ev) =>
                      setExterno(ev.currentTarget.value === EXTERNO)
                    }
                    className={campo}
                  >
                    <option value="">Elige…</option>
                    {opciones.personas.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.nombre}
                      </option>
                    ))}
                    <option value={EXTERNO}>
                      Externo (taller, proveedor)…
                    </option>
                  </select>
                </Campo>
                {externo && (
                  <Campo
                    id="responsableExterno"
                    label="Nombre del externo"
                    error={e.responsableExterno}
                  >
                    <input
                      id="responsableExterno"
                      name="responsableExterno"
                      required
                      maxLength={120}
                      defaultValue={v.responsableExterno}
                      className={campo}
                    />
                  </Campo>
                )}
              </>
            )
          ) : (
            <p className="text-sm text-muted sm:col-span-2">
              Elaborado por: {p?.responsable}.
            </p>
          )}
          <Campo
            id="supervisorId"
            label="V°B° · Supervisor que valida"
            error={
              supervisorSinFirma
                ? `${supervisor.nombre} no tiene su firma cargada (menú de su nombre → Mi firma). Pídele que la suba o elige otro supervisor.`
                : e.supervisorId
            }
            ayuda="Su firma se carga cuando da el V°B°."
          >
            <select
              id="supervisorId"
              name="supervisorId"
              required
              defaultValue={supervisorId}
              onChange={(ev) => setSupervisorId(ev.currentTarget.value)}
              aria-invalid={supervisorSinFirma || undefined}
              className={campo}
            >
              <option value="">Elige…</option>
              {opciones.supervisores.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nombre}
                  {x.cargo ? ` · ${x.cargo}` : ""}
                  {x.tieneFirma ? "" : " (sin firma)"}
                </option>
              ))}
            </select>
          </Campo>
          <p className="text-xs text-muted sm:col-span-2">
            La firma del responsable sale de su perfil (menú de su nombre → Mi
            firma). Sin firma no se guarda.
          </p>
        </Seccion>

        <Seccion n="19" titulo="Anexos · evidencia fotográfica">
          <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2">
            <input
              type="checkbox"
              checked={conFotos}
              onChange={(ev) => {
                const marcar = ev.currentTarget.checked;
                // Quitarlo con fotos guardadas las borra al guardar: se confirma.
                if (
                  !marcar &&
                  editando &&
                  p.fotos.length > 0 &&
                  !window.confirm(
                    `Se quitarán las ${p.fotos.length} foto(s) guardadas al guardar. ¿Continuar?`,
                  )
                ) {
                  return;
                }
                setConFotos(marcar);
              }}
            />
            Tiene evidencia fotográfica
          </label>
          {!conFotos ? (
            <>
              <p className="text-sm text-muted sm:col-span-2">
                Sin fotos: el reporte se guarda sin anexos.
              </p>
              {editando &&
                p.fotos.map((x) => (
                  <input
                    key={x.id}
                    type="hidden"
                    name="quitarFotos"
                    value={x.id}
                  />
                ))}
            </>
          ) : (
            <>
              {editando && p.fotos.length > 0 && (
                <div className="flex flex-wrap gap-3 sm:col-span-2">
                  {p.fotos.map((x, i) => (
                    <label key={x.id} className="flex flex-col gap-1 text-sm">
                      {x.url && (
                        // eslint-disable-next-line @next/next/no-img-element -- URL firmada de vida corta
                        <img
                          src={x.url}
                          alt={`Foto ${i + 1} (${ETAPA[x.etapa]})`}
                          className="size-24 rounded-lg border border-border object-cover"
                        />
                      )}
                      <span className="flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          name="quitarFotos"
                          value={x.id}
                        />
                        Quitar foto {i + 1} ({ETAPA[x.etapa]})
                      </span>
                    </label>
                  ))}
                </div>
              )}
              {Array.from(
                { length: Math.min(ranuras, Math.max(restantesFotos, 0)) },
                (_, i) => (
                  <RanuraFoto key={i} i={i} />
                ),
              )}
              {ranuras < restantesFotos && (
                <button
                  type="button"
                  onClick={() => setRanuras((n) => n + 1)}
                  className={`${boton.secundario} self-start`}
                >
                  + Otra foto
                </button>
              )}
            </>
          )}
        </Seccion>

        {estado.cruce && (
          <label className="flex items-start gap-2 rounded-lg border border-warn/40 bg-warn-soft px-3 py-2.5 text-sm lg:col-span-2">
            <input type="checkbox" name="confirmarCruce" className="mt-0.5" />
            <span>
              <strong className="font-semibold">Confirmo el cruce:</strong> el
              equipo tuvo dos intervenciones a la vez.
            </span>
          </label>
        )}
      </div>
      <div className="sticky bottom-0 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-surface px-4 py-3 sm:gap-3 sm:px-6 sm:py-4">
        {(previa.error ?? estado.error) && (
          <p
            className="w-full text-sm text-bad sm:mr-auto sm:w-auto"
            aria-live="polite"
          >
            {previa.error ?? estado.error}
          </p>
        )}
        <button type="button" onClick={onCerrar} className={boton.secundario}>
          Cancelar
        </button>
        <button
          type="button"
          onClick={previsualizar}
          disabled={
            !completo || supervisorSinFirma || pendiente || previa.generando
          }
          title={
            completo
              ? undefined
              : "Llena todos los campos obligatorios para ver el PDF."
          }
          className={boton.secundario}
        >
          {previa.generando ? "Generando…" : "Previsualizar PDF"}
        </button>
        <button type="submit" disabled={pendiente} className={boton.primario}>
          {pendiente ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </form>
  );
}

// Una foto nueva con su miniatura, etapa y descripción.
function RanuraFoto({ i }: { i: number }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => () => (url ? URL.revokeObjectURL(url) : undefined), [url]);
  return (
    <div className="grid items-center gap-2 sm:col-span-2 sm:grid-cols-[5rem_1fr_8rem_1fr]">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:)
        <img
          src={url}
          alt={`Vista previa de la foto ${i + 1}`}
          className="size-20 rounded-lg border border-border object-cover"
        />
      ) : (
        <span
          aria-hidden
          className="grid size-20 place-items-center rounded-lg border border-dashed border-border bg-surface-2 text-xs text-muted"
        >
          Sin foto
        </span>
      )}
      <input
        name="fotos"
        type="file"
        aria-label={`Foto ${i + 1}`}
        accept="image/jpeg,image/png,image/webp"
        onChange={(ev) => {
          const f = ev.currentTarget.files?.[0];
          setUrl(f ? URL.createObjectURL(f) : null);
        }}
        className={`${campo} file:mr-3 file:rounded-lg file:border-0 file:bg-surface-2 file:px-3 file:py-1 file:text-sm`}
      />
      <select
        name="fotoEtapa"
        aria-label={`Etapa de la foto ${i + 1}`}
        defaultValue="DESPUES"
        className={campo}
      >
        {ETAPAS_FOTO.map((x) => (
          <option key={x} value={x}>
            {ETAPA[x]}
          </option>
        ))}
      </select>
      <input
        name="fotoDescripcion"
        aria-label={`Descripción de la foto ${i + 1}`}
        placeholder="Descripción"
        maxLength={200}
        className={campo}
      />
    </div>
  );
}

type ParaVb = Pick<IntervencionDetalle, "id" | "codigo" | "equipo">;

// El supervisor da el V°B° (se carga su firma) u observa el reporte con una nota (vuelve al técnico).
export function ModalVb({
  intervencion: p,
  modo,
  refrescar = true,
}: {
  intervencion: ParaVb;
  modo: "aprobar" | "observar";
  refrescar?: boolean;
}) {
  const m = useModal();
  return (
    <>
      <button
        type="button"
        onClick={m.abrir}
        className={modo === "aprobar" ? boton.primario : boton.peligro}
      >
        {modo === "aprobar" ? "Dar V°B°" : "Observar"}
      </button>
      <Modal
        abierto={m.abierto}
        onCerrar={m.cerrar}
        titulo={
          modo === "aprobar" ? "V°B° Jefe / Supervisor" : "Observar el reporte"
        }
        descripcion={`${p.codigo} · ${p.equipo}`}
      >
        <FormVb
          key={m.vez}
          intervencion={p}
          modo={modo}
          refrescar={refrescar}
          onCerrar={m.cerrar}
        />
      </Modal>
    </>
  );
}

function FormVb({
  intervencion: p,
  modo,
  refrescar,
  onCerrar,
}: {
  intervencion: ParaVb;
  modo: "aprobar" | "observar";
  refrescar: boolean;
  onCerrar: () => void;
}) {
  const f = useFormulario<EstadoIntervencion>({
    accion: vbAction,
    onListo: onCerrar,
    refrescar,
    invalidar: INVALIDA,
    validar: (fd) => erroresZod(vbSchema, Object.fromEntries(fd)),
  });
  const { estado, pendiente } = f;
  const e = f.errores;
  const observar = modo === "observar";
  return (
    <form {...f.form}>
      <Clave />
      <input type="hidden" name="intervencionId" value={p.id} />
      <input type="hidden" name="aprobar" value={observar ? "no" : "si"} />
      <div className="grid gap-4 p-6">
        <p className="text-sm text-muted">
          {observar
            ? "Escribe qué debe corregir. El reporte vuelve al técnico como observado; cuando lo corrija, regresa a tu V°B°."
            : "Revisa el reporte y el PDF antes de validar. Al dar el V°B° se carga tu firma del perfil."}
        </p>
        <a
          href={`/api/intervenciones/${p.id}/pdf`}
          target="_blank"
          rel="noreferrer"
          className={`${boton.secundario} self-start`}
        >
          Ver PDF del formato
        </a>
        <Campo
          id="nota"
          label={observar ? "Observación" : "Comentario"}
          opcional={!observar}
          error={e.nota}
          ayuda={
            observar ? "Qué debe corregir (mínimo 5 caracteres)." : undefined
          }
        >
          <textarea
            id="nota"
            name="nota"
            rows={3}
            maxLength={1000}
            defaultValue={estado.valores?.nota}
            className={campo}
          />
        </Campo>
      </div>
      <PieFormulario
        estado={estado}
        pendiente={pendiente}
        texto={observar ? "Enviar observación" : "Dar V°B°"}
        peligro={observar}
        onCerrar={onCerrar}
      />
    </form>
  );
}

export function ModalEliminar({
  intervencion: p,
}: {
  intervencion: IntervencionDetalle;
}) {
  const m = useModal();
  return (
    <>
      <button type="button" onClick={m.abrir} className={boton.fantasma}>
        Eliminar
      </button>
      <Modal
        abierto={m.abierto}
        onCerrar={m.cerrar}
        titulo="¿Eliminar esta intervención?"
        descripcion={`${p.codigo} · ${p.equipo}. Queda registrado en la auditoría.`}
      >
        <FormEliminar key={m.vez} id={p.id} onCerrar={m.cerrar} />
      </Modal>
    </>
  );
}

function FormEliminar({ id, onCerrar }: { id: string; onCerrar: () => void }) {
  const f = useFormulario<EstadoIntervencion>({
    accion: eliminarAction,
    onListo: onCerrar,
    invalidar: INVALIDA,
  });
  const { estado, pendiente } = f;
  return (
    <form {...f.form}>
      <input type="hidden" name="intervencionId" value={id} />
      <PieFormulario
        estado={estado}
        pendiente={pendiente}
        texto="Eliminar"
        peligro
        onCerrar={onCerrar}
      />
    </form>
  );
}

// 12 y 13: lista fija; «Otros» abre un campo con su propia etiqueta (como «Otro motivo»).
function SelectorResponsable({
  id,
  label,
  otro,
  opciones,
  valor,
  onCambio,
  valorOtro,
  error,
  errorOtro,
}: {
  id: string;
  label: string;
  otro: string;
  opciones: Record<string, string>;
  valor: string;
  onCambio: (v: string) => void;
  valorOtro: string;
  error?: string;
  errorOtro?: string;
}) {
  return (
    <div className="grid gap-2">
      <Campo id={id} label={label} error={error}>
        <select
          id={id}
          name={id}
          required
          defaultValue={valor}
          onChange={(ev) => onCambio(ev.currentTarget.value)}
          aria-invalid={error ? true : undefined}
          className={campo}
        >
          <option value="">Elige…</option>
          {Object.entries(opciones).map(([k, t]) => (
            <option key={k} value={k}>
              {t}
            </option>
          ))}
        </select>
      </Campo>
      {valor === "OTROS" && (
        <div className="animar-aparecer rounded-xl border border-dashed border-border-strong bg-surface-2/60 p-3">
          <label htmlFor={`${id}Otro`} className={etiqueta}>
            {otro}
          </label>
          <input
            id={`${id}Otro`}
            name={`${id}Otro`}
            required
            maxLength={80}
            defaultValue={valorOtro}
            aria-invalid={errorOtro ? true : undefined}
            className={campo}
            autoFocus
          />
          {errorOtro && (
            <p data-error role="alert" className="mt-1.5 text-sm text-bad">
              {errorOtro}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
