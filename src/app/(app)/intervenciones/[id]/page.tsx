import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ComponentProps } from "react";
import { z } from "zod";
import { exigirAccesoEnPagina } from "@/modules/acceso/infrastructure/sesion";
import {
  opcionesIntervencion,
  verIntervencion,
} from "@/modules/intervenciones/application/casos-uso";
import { reposIntervenciones } from "@/modules/intervenciones/infrastructure";
import { puede } from "@/modules/identidad/domain/permisos";
import {
  ESTADOS_FINALES,
  type IntervencionDetalle,
} from "@/modules/intervenciones/application/repositorios";
import { boton, cabeceraSeccion, tarjeta } from "@/shared/ui/estilos";
import { IconoAtras, IconoIntervencion } from "@/shared/ui/iconos";
import { Encabezado, Esqueleto } from "../../encabezado";
import { ModalEliminar, ModalF40, ModalVb } from "../formulario-f40";
import {
  nombreResponsable,
  RESPONSABLES_DEMORA,
  RESPONSABLES_PARADA,
} from "@/modules/intervenciones/domain/responsables";
import { BotonWhatsapp } from "../whatsapp";

export const metadata: Metadata = { title: "Intervención" };

export default function IntervencionPage({
  params,
}: PageProps<"/intervenciones/[id]">) {
  return (
    <>
      <Link
        href="/intervenciones"
        className="mb-3 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg"
      >
        <IconoAtras width={16} height={16} />
        Registro de intervenciones
      </Link>
      <Suspense
        fallback={
          <div className="flex flex-col gap-6">
            <Esqueleto alto="h-16" />
            <Esqueleto alto="h-72" cargando="Cargando intervención…" />
          </div>
        }
      >
        <Detalle params={params} />
      </Suspense>
    </>
  );
}

const pill = "rounded-full px-2.5 py-0.5 text-xs font-semibold tracking-normal";
const nf = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });
const hora = (t: string | null) => (t ? t.replace("T", " ") : "—");

async function Detalle({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const repos = await reposIntervenciones();
  // La intervención se pide a la vez que la sesión (RLS ya filtra por usuario; si no hay acceso,
  // la página redirige y esto se descarta). Sin URL firmadas: esas llegan después (`urls`).
  const pedida = repos.lector.obtener(id, false);
  pedida.catch(() => {});
  // La zona horaria de la empresa también: así la página espera un solo viaje, no dos en fila.
  const empresa = repos.trabajos.lector.empresa(null);
  empresa.catch(() => {});
  const actor = await exigirAccesoEnPagina({
    accion: "leer",
    recurso: "intervenciones",
  });
  // Quien puede cerrar o corregir necesitará las opciones del formulario: se piden a la vez que la intervención.
  const pedidas = puede(actor.rol, "editar", "intervenciones")
    ? opcionesIntervencion(actor, repos)
    : null;
  pedidas?.catch(() => {}); // si al final no se usan, que un fallo no quede sin atender
  const r = await verIntervencion(actor, id, repos, undefined, pedida, empresa);
  if (!r.ok) throw r.error;
  if (!r.value) notFound();
  const {
    intervencion: p,
    cierra,
    edita,
    valida,
    elimina,
    ahora,
  } = r.value;
  // Fotos y firmas se muestran cuando lleguen sus URL, sin frenar el resto de la página.
  const urls = repos.lector
    .urls([...p.fotos.map((f) => f.ruta), ...p.firmas.map((f) => f.ruta)])
    .catch(() => ({}) as Record<string, string>);
  const yo = { rol: actor.rol, personaId: actor.personaId };
  const demora =
    p.duracionHoras !== null && p.horasReales !== null
      ? Math.round((p.duracionHoras - p.horasReales) * 100) / 100
      : null;

  return (
    <>
      <Encabezado
        icono={IconoIntervencion}
        color="var(--mod-intervenciones)"
        titulo={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{p.codigo}</span>
            <span
              className={`${pill} ${p.estado === "ABIERTA" ? "bg-warn-soft text-warn" : "bg-ok-soft text-ok"}`}
            >
              {p.estado === "ABIERTA" ? "Abierta" : "Cerrada"}
            </span>
            <span
              className={`${pill} ${p.esPlanificado ? "bg-surface-2 text-muted" : "bg-bad-soft text-bad"}`}
            >
              {TIPO[p.tipoParada]}
            </span>
            {p.vbEstado && (
              <span className={`${pill} ${VB[p.vbEstado].clase}`}>
                {VB[p.vbEstado].texto}
              </span>
            )}
          </span>
        }
        descripcion={
          <span>
            <span className="font-mono">{p.equipo}</span> · {p.motivoCodigo} —{" "}
            {p.motivo}
          </span>
        }
        acciones={
          <>
            {elimina && <ModalEliminar intervencion={p} />}
            {p.estado === "CERRADA" && (
              <>
                <a
                  href={`/api/intervenciones/${p.id}/pdf`}
                  target="_blank"
                  rel="noreferrer"
                  className={boton.secundario}
                >
                  PDF
                </a>
                <BotonWhatsapp
                  id={p.id}
                  codigo={p.codigo}
                  resumen={`${p.codigo} · ${p.equipo} · ${p.motivoCodigo} · ${hora(p.inicio)} → ${hora(p.fin)} (${horas(p.duracionHoras)}). V°B°: ${p.vbEstado ? VB[p.vbEstado].texto : "no aplica"}.`}
                />
              </>
            )}
            {(edita || cierra) && pedidas && (
              <Suspense fallback={null}>
                <FormularioF40
                  modo={edita ? "editar" : "cerrar"}
                  opciones={pedidas}
                  urls={urls}
                  intervencion={p}
                  ahora={ahora}
                  yo={yo}
                />
              </Suspense>
            )}
            {valida && (
              <>
                <ModalVb intervencion={p} modo="observar" />
                <ModalVb intervencion={p} modo="aprobar" />
              </>
            )}
          </>
        }
      />

      {p.vbEstado === "OBSERVADO" && (
        <p className="mb-6 rounded-xl border border-bad/30 bg-bad-soft px-5 py-3.5 text-sm">
          <strong className="font-semibold">
            Observado por {p.vbPor ?? "el supervisor"}:
          </strong>{" "}
          {p.vbNota}
          {edita && " — corrígelo con Editar."}
        </p>
      )}
      {p.cruceConfirmado && (
        <p className="mb-6 rounded-xl border border-warn/30 bg-warn-soft px-5 py-3.5 text-sm">
          Se cruza con otra parada del mismo equipo (confirmado al registrar).
        </p>
      )}

      <section className={`${tarjeta} overflow-hidden`}>
        <div className={cabeceraSeccion}>
          <h2 className="text-sm font-semibold tracking-tight">Datos</h2>
        </div>
        <dl className="grid gap-5 p-5 text-sm sm:grid-cols-3 sm:p-6">
          <Dato etiqueta="Parada" valor={hora(p.inicio)} mono />
          <Dato etiqueta="Salida" valor={hora(p.fin)} mono />
          <Dato
            etiqueta="Fuera de servicio / tiempo real / demora"
            valor={`${horas(p.duracionHoras)} / ${horas(p.horasReales)} / ${horas(demora)}`}
            mono
          />
          <Dato
            etiqueta="Horómetro parada / salida"
            valor={`${nf.format(p.horometroInicio)} / ${p.horometroFin === null ? "—" : nf.format(p.horometroFin)}`}
            mono
          />
          <Dato etiqueta="Responsable (elaborado por)" valor={p.responsable} />
          <Dato etiqueta="Supervisor que valida" valor={p.supervisor ?? "—"} />
          <Dato
            etiqueta="Lugar / frente"
            valor={`${p.lugar ?? "—"} / ${p.frente ?? "—"}`}
          />
          <Dato
            etiqueta="Turno"
            valor={p.turno === "NOCHE" ? "Noche" : "Día"}
          />
          <Dato
            etiqueta="Resp. parada / demora"
            valor={`${nombreResponsable(RESPONSABLES_PARADA, p.areaParada, p.areaParadaOtro) ?? "—"} / ${nombreResponsable(RESPONSABLES_DEMORA, p.areaDemora, p.areaDemoraOtro) ?? "—"}`}
          />
          <Dato
            etiqueta="Sistemas"
            valor={
              p.sistemas.length
                ? p.sistemas.map((x) => x.nombre).join(", ")
                : "—"
            }
          />
          {p.motivoOtro && <Dato etiqueta="Otro motivo" valor={p.motivoOtro} />}
          {p.sintoma && (
            <div className="sm:col-span-3">
              <dt className="text-xs text-muted">Síntoma / falla reportada</dt>
              <dd className="mt-0.5 whitespace-pre-line">{p.sintoma}</dd>
            </div>
          )}
          {p.tareas.length === 0 && (
            <div className="sm:col-span-3">
              <dt className="text-xs text-muted">Tarea realizada</dt>
              <dd className="mt-0.5 whitespace-pre-line">
                {p.descripcion ?? "—"}
              </dd>
            </div>
          )}
          {p.observaciones && (
            <div className="sm:col-span-3">
              <dt className="text-xs text-muted">Observaciones</dt>
              <dd className="mt-0.5 whitespace-pre-line">{p.observaciones}</dd>
            </div>
          )}
          {p.backlog && (
            <div>
              <dt className="text-xs text-muted">Backlog</dt>
              <dd className="mt-0.5">
                <Link
                  href={`/trabajos/${p.backlog.id}`}
                  className="font-mono text-xs font-semibold text-primary hover:underline"
                >
                  {p.backlog.codigo}
                </Link>
              </dd>
            </div>
          )}
        </dl>
        {p.fotos.length > 0 && (
          <Suspense fallback={<Fotos fotos={p.fotos} />}>
            <FotosConUrl fotos={p.fotos} urls={urls} />
          </Suspense>
        )}
      </section>

      {(p.cierraBacklog || p.registroEngraseId) && (
        <p className="mt-6 text-sm text-muted">
          {p.cierraBacklog && (
            <>
              Cierra el backlog{" "}
              <Link
                href={`/trabajos/${p.cierraBacklog.id}`}
                className="font-mono font-semibold text-primary hover:underline"
              >
                {p.cierraBacklog.codigo}
              </Link>{" "}
              (pasa a validación en Trabajos).{" "}
            </>
          )}
          {p.registroEngraseId &&
            "Registrado también en el Control diario de engrase."}
        </p>
      )}
      {p.analisis && (
        <section className={`${tarjeta} mt-6 overflow-hidden`}>
          <div className={cabeceraSeccion}>
            <h2 className="text-sm font-semibold tracking-tight">
              Análisis de falla
            </h2>
          </div>
          <dl className="grid gap-5 p-5 text-sm sm:grid-cols-3 sm:p-6">
            <Dato etiqueta="Componente" valor={p.analisis.componente ?? "—"} />
            <Dato
              etiqueta="Modo de falla"
              valor={p.analisis.modoFalla ?? "—"}
            />
            <Dato
              etiqueta="Causa raíz"
              valor={p.analisis.causas.join(", ") || "—"}
            />
            <Dato
              etiqueta="Estado final"
              valor={ESTADOS_FINALES[p.analisis.estadoFinal]}
            />
            <Dato
              etiqueta="Próximo mantenimiento"
              valor={
                [
                  p.analisis.proxTipo,
                  p.analisis.proxHorometro !== null &&
                    nf.format(p.analisis.proxHorometro),
                ]
                  .filter(Boolean)
                  .join(" · ") || "—"
              }
            />
            <Dato
              etiqueta="Acción para evitar recurrencia"
              valor={p.analisis.accion ?? "—"}
            />
          </dl>
        </section>
      )}
      {p.pendientes.length > 0 && (
        <Tabla
          titulo="Pendientes"
          columnas={["#", "Pendiente", "Backlog"]}
          filas={p.pendientes.map((x, i) => [
            String(i + 1),
            x.descripcion,
            x.backlogCodigo ?? "—",
          ])}
        />
      )}
      {p.tareas.length > 0 && (
        <Tabla
          titulo="Tareas realizadas"
          columnas={["#", "Descripción"]}
          filas={p.tareas.map((t, i) => [String(i + 1), t.descripcion])}
        />
      )}
      {p.materiales.length > 0 && (
        <Tabla
          titulo="Materiales y/o repuestos"
          columnas={["Material / repuesto", "Cant.", "Und", "Observaciones"]}
          filas={p.materiales.map((m) => [
            m.material,
            m.cantidad === null ? "—" : nf.format(m.cantidad),
            m.unidad ?? "—",
            m.observacion ?? "—",
          ])}
        />
      )}

      {(p.firmas.length > 0 || p.historial.length > 0) && (
        <section className={`${tarjeta} mt-6 overflow-hidden`}>
          <div className={cabeceraSeccion}>
            <h2 className="text-sm font-semibold tracking-tight">
              Firmas y V°B°
            </h2>
          </div>
          <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
            {p.firmas.map((f) => (
              <figure
                key={f.tipo}
                className="rounded-xl border border-border p-4"
              >
                <figcaption className="text-xs text-muted">
                  {f.tipo === "RESPONSABLE"
                    ? "Elaborado por"
                    : "V°B° Jefe / Supervisor"}
                </figcaption>
                <Suspense
                  fallback={
                    <span className="my-2 block h-16 w-32 animate-pulse rounded bg-surface-2" />
                  }
                >
                  <FirmaConUrl ruta={f.ruta} nombre={f.nombre} urls={urls} />
                </Suspense>
                <p className="text-sm font-medium">{f.nombre}</p>
                <p className="text-xs text-muted">
                  {f.cargo ?? ""} {f.fecha.slice(0, 16).replace("T", " ")}
                </p>
              </figure>
            ))}
          </div>
          {p.historial.length > 0 && (
            <ol className="border-t border-border px-5 py-4 text-sm sm:px-6">
              {p.historial.map((h, i) => (
                <li key={i} className="py-1">
                  <span className="font-mono text-xs text-muted">
                    {h.fecha.slice(0, 16).replace("T", " ")}
                  </span>{" "}
                  · {EVENTO[h.evento]} por {h.usuario}
                  {h.nota && <span className="text-muted"> — {h.nota}</span>}
                </li>
              ))}
            </ol>
          )}
        </section>
      )}
    </>
  );
}

const TIPO = {
  PLANIFICADA: "Planificada",
  NO_PLANIFICADA: "No planificada",
  OTROS: "Otros",
} as const;
const VB = {
  PENDIENTE: { texto: "V°B° pendiente", clase: "bg-warn-soft text-warn" },
  APROBADO: { texto: "V°B° aprobado", clase: "bg-ok-soft text-ok" },
  OBSERVADO: { texto: "Observado", clase: "bg-bad-soft text-bad" },
} as const;
const ETAPA = {
  ANTES: "Antes",
  DURANTE: "Durante",
  DESPUES: "Después",
} as const;
const EVENTO = {
  ENVIAR: "Enviado a V°B°",
  EDITAR: "Corregido",
  APROBAR: "V°B° aprobado",
  OBSERVAR: "Observado",
} as const;
const horas = (h: number | null) => (h === null ? "—" : `${nf.format(h)} h`);

type Urls = Promise<Record<string, string>>;
type Foto = IntervencionDetalle["fotos"][number];

// El formulario muestra las fotos ya guardadas: espera sus URL y las opciones, sin frenar la página.
async function FormularioF40({
  opciones,
  urls,
  intervencion,
  ...resto
}: Omit<ComponentProps<typeof ModalF40>, "opciones" | "intervencion"> & {
  opciones: ReturnType<typeof opcionesIntervencion>;
  urls: Urls;
  intervencion: IntervencionDetalle;
}) {
  const [o, u] = await Promise.all([opciones, urls]);
  if (!o.ok) return null;
  const con = {
    ...intervencion,
    fotos: intervencion.fotos.map((f) => ({ ...f, url: u[f.ruta] ?? null })),
    firmas: intervencion.firmas.map((f) => ({ ...f, url: u[f.ruta] ?? null })),
  };
  return <ModalF40 {...resto} opciones={o.value} intervencion={con} />;
}

async function FotosConUrl({ fotos, urls }: { fotos: Foto[]; urls: Urls }) {
  const u = await urls;
  return <Fotos fotos={fotos.map((f) => ({ ...f, url: u[f.ruta] ?? null }))} />;
}

// Sin URL (aún cargando o no disponible): un recuadro del mismo tamaño.
function Fotos({ fotos }: { fotos: Foto[] }) {
  return (
    <div className="grid grid-cols-3 gap-3 border-t border-border px-5 py-4 sm:grid-cols-5 sm:px-6">
      {fotos.map((f) =>
        f.url ? (
          <a key={f.id} href={f.url} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element -- URL firmada de vida corta */}
            <img
              src={f.url}
              alt={f.descripcion ?? `Foto (${ETAPA[f.etapa]})`}
              className="aspect-square w-full rounded-lg border border-border object-cover"
            />
            <span className="mt-1 block text-xs text-muted">
              {ETAPA[f.etapa]}
              {f.descripcion ? ` · ${f.descripcion}` : ""}
            </span>
          </a>
        ) : (
          <span
            key={f.id}
            className="aspect-square rounded-lg border border-border bg-surface-2"
          />
        ),
      )}
    </div>
  );
}

async function FirmaConUrl({
  ruta,
  nombre,
  urls,
}: {
  ruta: string;
  nombre: string;
  urls: Urls;
}) {
  const url = (await urls)[ruta];
  if (!url) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- URL firmada de vida corta
    <img
      src={url}
      alt={`Firma de ${nombre}`}
      className="my-2 h-16 object-contain"
    />
  );
}

function Tabla({
  titulo,
  columnas,
  filas,
}: {
  titulo: string;
  columnas: string[];
  filas: string[][];
}) {
  return (
    <section className={`${tarjeta} mt-6 overflow-hidden`}>
      <div className={cabeceraSeccion}>
        <h2 className="text-sm font-semibold tracking-tight">{titulo}</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-surface-2/70 text-left">
            <tr>
              {columnas.map((c) => (
                <th
                  key={c}
                  className="px-4 py-2.5 text-[10px] font-semibold tracking-[0.13em] text-muted uppercase"
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filas.map((f, i) => (
              <tr key={i}>
                {f.map((c, k) => (
                  <td
                    key={k}
                    className="px-4 py-2.5 align-top whitespace-pre-line"
                  >
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Dato({
  etiqueta,
  valor,
  mono,
}: {
  etiqueta: string;
  valor: string;
  mono?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{etiqueta}</dt>
      <dd
        className={`mt-0.5 font-medium ${mono ? "font-mono tabular-nums" : ""}`}
      >
        {valor}
      </dd>
    </div>
  );
}
