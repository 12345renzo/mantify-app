// «Previsualizar PDF»: arma el reporte con lo que hay en el formulario, en el navegador y sin guardar
// nada. Revisa lo que se puede revisar sin la base; cruces, fecha futura y firmas se revisan al Guardar.
import { duracionHoras, type FechaHora } from "../domain/duracion";
import { horasRealesValidas } from "../domain/acceso";
import {
  MAX_FOTOS_INTERVENCION,
  problemaHorometro,
} from "../domain/revision-intervencion";
import type { VistaPreviaEntrada } from "./esquemas";
import type { IntervencionDetalle, OpcionesIntervencion } from "./repositorios";

export type ContextoVistaPrevia = {
  opciones: OpcionesIntervencion;
  // Cerrar/editar: la intervención guardada (equipo, inicio y responsable salen de aquí).
  intervencion?: IntervencionDetalle;
  // Cierre de OT: el código del equipo del backlog.
  equipoOt?: string;
  // Clave en el mapa de archivos de la firma propia (si el responsable es quien llena el formulario).
  firmaPropia: string | null;
  ahora: FechaHora;
  // Fotos nuevas: van en el mapa de archivos como nueva-0, nueva-1…
  nuevas: number;
};

// Devuelve el reporte o la clave del mensaje de error (las mismas de Guardar).
export function armarVistaPrevia(
  e: VistaPreviaEntrada,
  c: ContextoVistaPrevia,
): { ok: true; value: IntervencionDetalle } | { ok: false; error: string } {
  const p = c.intervencion;
  const o = c.opciones;
  const falla = (error: string) => ({ ok: false as const, error });
  const inicio = p?.inicio ?? e.inicio;
  const horometroInicio = p?.horometroInicio ?? e.horometroInicio;
  if (!inicio || horometroInicio === undefined) return falla("datos");
  if (e.fin <= inicio) return falla("salida_antes");
  const eq = o.equipos.find(
    (x) => x.id === (p?.equipoId ?? e.equipoId) || x.codigo === c.equipoOt,
  );
  const horometro = problemaHorometro(horometroInicio, e.horometroFin, eq?.tipoMedidor);
  if (horometro) return falla(horometro.toLowerCase());
  const duracion = duracionHoras(inicio, e.fin);
  if (!horasRealesValidas(e.horasReales, duracion))
    return falla("horas_reales");
  const quedan = (p?.fotos ?? []).filter((f) => !e.quitarFotos.includes(f.id));
  if (quedan.length + c.nuevas > MAX_FOTOS_INTERVENCION)
    return falla("fotos_maximo");
  const sup = o.supervisores.find((s) => s.id === e.supervisorId);
  if (!sup) return falla("supervisor_no_valido");
  if (!sup.tieneFirma) return falla("supervisor_sin_firma");
  const motivo = o.motivos.find((m) => m.id === e.motivoId);
  if (!motivo) return falla("motivo_no_valido");
  const equipo =
    p?.equipo ??
    c.equipoOt ??
    o.equipos.find((x) => x.id === e.equipoId)?.codigo;
  if (!equipo) return falla("equipo_no_valido");
  const responsableId = p ? p.responsableId : (e.responsableId ?? null);
  const responsable =
    p?.responsable ??
    o.personas.find((x) => x.id === responsableId)?.nombre ??
    e.responsableExterno ??
    "—";
  const sistemas = [
    ...e.sistemas.map((id) => ({
      sistemaId: id,
      nombre: o.sistemas.find((s) => s.id === id)?.nombre ?? "—",
    })),
    ...(e.sistemaOtro ? [{ sistemaId: null, nombre: e.sistemaOtro }] : []),
  ];
  return {
    ok: true,
    value: {
      id: p?.id ?? "",
      codigo: p?.codigo ?? "VISTA PREVIA",
      equipoId: p?.equipoId ?? e.equipoId ?? "",
      equipo,
      motivoCodigo: motivo.codigo,
      motivo: motivo.nombre,
      esPlanificado: e.tipoParada === "PLANIFICADA",
      inicio,
      fin: e.fin,
      duracionHoras: duracion,
      horometroInicio,
      horometroFin: e.horometroFin,
      responsableId,
      responsable,
      descripcion: e.tareas.map((t) => t.descripcion).join("\n"),
      areaParada: e.areaParada,
      areaParadaOtro: e.areaParada === "OTROS" ? e.areaParadaOtro : null,
      areaDemora: e.areaDemora,
      areaDemoraOtro: e.areaDemora === "OTROS" ? e.areaDemoraOtro : null,
      estado: "CERRADA",
      cruceConfirmado: false,
      backlog: null,
      creadoPor: null,
      supervisorId: sup.id,
      version: p?.version ?? 1,
      tipoParada: e.tipoParada,
      turno: e.turno,
      lugar: e.lugar,
      frente: e.frente,
      horasReales: e.horasReales,
      observaciones: e.observaciones,
      sintoma: p?.sintoma ?? null,
      motivoOtro: motivo.codigo === "OTROS" ? e.motivoOtro : null,
      supervisor: sup.nombre,
      vbEstado: "PENDIENTE",
      vbNota: null,
      sistema: sistemas[0]?.nombre ?? null,
      flota: p?.flota ?? eq?.categoria ?? "",
      creadoEn: "",
      nFotos: quedan.length + c.nuevas,
      fotos: [
        ...quedan,
        ...Array.from({ length: c.nuevas }, (_, i) => ({
          id: `nueva-${i}`,
          ruta: `nueva-${i}`,
          url: null,
          etapa: e.fotosMeta[i]?.etapa ?? "DESPUES",
          descripcion: e.fotosMeta[i]?.descripcion ?? null,
        })),
      ],
      motivoId: motivo.id,
      lugarId: null,
      frenteId: null,
      sistemas,
      tareas: e.tareas.map((t) => ({
        descripcion: t.descripcion,
        tecnico: null,
        hh: null,
      })),
      materiales: e.materiales,
      firmas: c.firmaPropia
        ? [
            {
              tipo: "RESPONSABLE",
              ruta: c.firmaPropia,
              nombre: responsable,
              cargo: null,
              url: null,
              fecha: c.ahora,
            },
          ]
        : [],
      historial: [],
      vbPor: null,
      vbEn: null,
      cierraBacklog: null,
      analisis: null,
      pendientes: [],
      registroEngraseId: null,
    },
  };
}
