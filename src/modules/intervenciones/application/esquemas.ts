import { z } from "zod";
import { parsearHorometro } from "@/modules/equipos/domain/horometro";
import {
  clave,
  textoOpcional,
  texto,
} from "@/modules/trabajos/application/esquemas";
import { esFechaISO } from "@/shared/kernel/fechas";
import {
  sanearBusqueda,
  valoresUrl,
  type ParamsUrl,
} from "@/shared/kernel/pagina";
import { esFechaHora } from "../domain/duracion";
import {
  MOTIVOS_LISTA,
  VISTAS_LISTA,
  type VistaLista,
} from "../domain/listado";
import {
  RESPONSABLES_DEMORA,
  RESPONSABLES_PARADA,
  type ResponsableDemora,
  type ResponsableParada,
} from "../domain/responsables";

const fechaHora = z.string().refine(esFechaHora, "Fecha y hora no válidas.");

const horometro = z
  .string()
  .transform((v) => parsearHorometro(v))
  .refine(
    (v) => v !== null,
    "Un número entre 0 y 1000000, con punto decimal (ej. 1500.5), sin comas.",
  )
  .transform((v) => v as number);

const opcionalId = z
  .union([z.literal(""), z.uuid()])
  .transform((v) => v || null);

// "on" de un checkbox marcado.
const marcado = z
  .string()
  .optional()
  .transform((v) => v === "on" || v === "true");

export const TIPOS_PARADA = ["PLANIFICADA", "NO_PLANIFICADA", "OTROS"] as const;
export type TipoParada = (typeof TIPOS_PARADA)[number];
export const TURNOS = ["DIA", "NOCHE"] as const;
export const ETAPAS_FOTO = ["ANTES", "DURANTE", "DESPUES"] as const;
export const MAX_TAREAS = 12;
export const MAX_MATERIALES = 10;

const tipoParada = z.enum(TIPOS_PARADA, "Marca el tipo de parada.");
const turno = z.enum(TURNOS, "Elige el turno.");
const lugarId = z.uuid("Elige el lugar de intervención.");
const frenteId = z.uuid("Elige el proyecto o frente de trabajo.");

// Vacío = sin dato; si hay algo, número con punto decimal (hasta 2 decimales).
const decimalOpcional = z
  .string()
  .trim()
  .refine(
    (v) => v === "" || /^\d{1,8}(\.\d{1,2})?$/.test(v),
    "Un número con punto decimal (ej. 1.5).",
  )
  .transform((v) => (v === "" ? null : Number(v)));

const responsable = {
  responsableId: opcionalId,
  responsableExterno: textoOpcional(120),
};
const reglaResponsable = {
  check: (d: {
    responsableId: string | null;
    responsableExterno: string | null;
  }) => (d.responsableId === null) !== (d.responsableExterno === null),
  error: {
    path: ["responsableExterno"],
    message: "Elige a la persona responsable o escribe el nombre del externo.",
  },
};

export const iniciarSchema = z
  .object({
    equipoId: z.uuid("Elige un equipo."),
    motivoId: z.uuid("Elige el motivo."),
    tipoParada,
    turno,
    lugarId,
    frenteId,
    inicio: fechaHora,
    horometroInicio: horometro,
    ...responsable,
    sintoma: textoOpcional(2000, true),
    confirmarCruce: marcado,
    clave,
  })
  .refine(reglaResponsable.check, reglaResponsable.error);
export type IniciarEntrada = z.output<typeof iniciarSchema>;
export type DatosInicio = Omit<IniciarEntrada, "clave" | "confirmarCruce">;

// Lo que pide el formato SGIF-FOR-MTTO-40 al cerrar (secciones 5 a 19).
const f40 = {
  fin: fechaHora,
  horometroFin: horometro,
  horasReales: z
    .string()
    .trim()
    .refine(
      (v) => /^\d{1,4}(\.\d{1,2})?$/.test(v) && Number(v) > 0,
      "Ingresa el tiempo real de la intervención (h).",
    )
    .transform(Number),
  tipoParada,
  motivoId: z.uuid("Marca el motivo de parada."),
  motivoOtro: textoOpcional(120),
  turno,
  // 11-14: texto libre (ya no catálogo).
  lugar: texto(120, "Escribe el lugar de intervención."),
  frente: texto(120, "Escribe el proyecto o frente de trabajo."),
  areaParada: z.enum(
    Object.keys(RESPONSABLES_PARADA) as [
      ResponsableParada,
      ...ResponsableParada[],
    ],
    "Elige el responsable de la parada.",
  ),
  areaParadaOtro: textoOpcional(80),
  areaDemora: z.enum(
    Object.keys(RESPONSABLES_DEMORA) as [
      ResponsableDemora,
      ...ResponsableDemora[],
    ],
    "Elige el responsable de la demora.",
  ),
  areaDemoraOtro: textoOpcional(80),
  supervisorId: z.uuid("Elige al supervisor que validará el reporte (V°B°)."),
  sistemas: z.array(z.uuid()).max(30),
  sistemaOtro: textoOpcional(120),
  tareas: z
    .array(z.object({ descripcion: texto(500, "Describe la tarea.", true) }))
    .min(1, "Describe al menos un trabajo realizado.")
    .max(
      MAX_TAREAS,
      `El formato admite hasta ${MAX_TAREAS} tareas: agrupa algunas.`,
    ),
  materiales: z
    .array(
      z.object({
        material: texto(200, "Escribe el material o repuesto."),
        cantidad: decimalOpcional,
        unidad: textoOpcional(20),
        observacion: textoOpcional(200),
      }),
    )
    .max(
      MAX_MATERIALES,
      `El formato admite hasta ${MAX_MATERIALES} materiales: agrupa algunos.`,
    ),
  observaciones: textoOpcional(3000, true),
  // Solo con motivo ENGRASE: queda también en el control diario de engrase.
  engrase: z
    .object({
      tipoGrasaId: z.uuid("Elige el tipo de grasa."),
      completo: z.boolean(),
      observacion: textoOpcional(300),
    })
    .nullable(),
  fotosMeta: z
    .array(
      z.object({
        etapa: z.enum(ETAPAS_FOTO),
        descripcion: textoOpcional(200),
      }),
    )
    .max(6),
  confirmarCruce: marcado,
  clave,
};
const reglaSistemas = {
  check: (d: { sistemas: string[]; sistemaOtro: string | null }) =>
    d.sistemas.length > 0 || d.sistemaOtro !== null,
  error: {
    path: ["sistemas"],
    message: "Marca al menos un sistema intervenido.",
  },
};

// «Otros» en 12 o 13 exige escribir cuál (3 a 80 caracteres).
type ConOtros = {
  areaParada: string;
  areaParadaOtro: string | null;
  areaDemora: string;
  areaDemoraOtro: string | null;
};
const otroValido = (codigo: string, texto: string | null) =>
  codigo !== "OTROS" || (texto?.length ?? 0) >= 3;
const reglaParadaOtro = {
  check: (d: ConOtros) => otroValido(d.areaParada, d.areaParadaOtro),
  error: {
    path: ["areaParadaOtro"],
    message:
      "Escribe cuál es el otro responsable de la parada (mínimo 3 caracteres).",
  },
};
const reglaDemoraOtro = {
  check: (d: ConOtros) => otroValido(d.areaDemora, d.areaDemoraOtro),
  error: {
    path: ["areaDemoraOtro"],
    message:
      "Escribe cuál es el otro responsable de la demora (mínimo 3 caracteres).",
  },
};

export const cerrarSchema = z
  .object({ intervencionId: z.uuid(), ...f40 })
  .refine(reglaSistemas.check, reglaSistemas.error)
  .refine(reglaParadaOtro.check, reglaParadaOtro.error)
  .refine(reglaDemoraOtro.check, reglaDemoraOtro.error);
export type CerrarEntrada = z.output<typeof cerrarSchema>;
export type DatosF40 = Omit<
  CerrarEntrada,
  "intervencionId" | "clave" | "confirmarCruce"
>;

// Trabajo ya terminado: los datos de inicio y del F-40 a la vez.
export const registrarSchema = z
  .object({
    equipoId: z.uuid("Elige el código del equipo."),
    inicio: fechaHora,
    horometroInicio: horometro,
    ...responsable,
    ...f40,
  })
  .refine(reglaSistemas.check, reglaSistemas.error)
  .refine(reglaParadaOtro.check, reglaParadaOtro.error)
  .refine(reglaDemoraOtro.check, reglaDemoraOtro.error)
  .refine(reglaResponsable.check, reglaResponsable.error);
export type RegistrarEntrada = z.output<typeof registrarSchema>;

export const editarSchema = z
  .object({
    intervencionId: z.uuid(),
    version: z.coerce.number().int().min(1),
    quitarFotos: z.array(z.uuid()).max(6),
    ...f40,
  })
  .refine(reglaSistemas.check, reglaSistemas.error)
  .refine(reglaParadaOtro.check, reglaParadaOtro.error)
  .refine(reglaDemoraOtro.check, reglaDemoraOtro.error);
export type EditarEntrada = z.output<typeof editarSchema>;

// «Previsualizar PDF» (en el navegador, sin guardar): los mismos campos del F-40 que Guardar.
// Los de inicio solo existen al registrar o cerrar OT; en cerrar/editar salen de la intervención.
const siHay = <T extends z.ZodType>(s: T) =>
  z.preprocess((v) => (v === "" ? undefined : v), s.optional());
export const vistaPreviaSchema = z
  .object({
    equipoId: siHay(z.uuid("Elige el código del equipo.")),
    inicio: siHay(fechaHora),
    horometroInicio: siHay(horometro),
    responsableId: siHay(z.uuid()),
    responsableExterno: textoOpcional(120),
    quitarFotos: z.array(z.uuid()).max(6),
    ...f40,
  })
  .refine(reglaSistemas.check, reglaSistemas.error)
  .refine(reglaParadaOtro.check, reglaParadaOtro.error)
  .refine(reglaDemoraOtro.check, reglaDemoraOtro.error);
export type VistaPreviaEntrada = z.output<typeof vistaPreviaSchema>;

export const CAUSAS_RAIZ = [
  "Desgaste",
  "Falta de mantenimiento",
  "Mala operación",
  "Falla de material",
  "Contaminación",
  "Lubricación deficiente",
  "Sobrecarga",
  "Factor externo",
] as const;

// Cierre de un backlog/OT: el F-40 más el análisis de falla y los pendientes (el equipo es el del backlog).
export const cerrarOtSchema = z
  .object({
    backlogId: z.uuid(),
    inicio: fechaHora,
    horometroInicio: horometro,
    ...responsable,
    ...f40,
    sintoma: textoOpcional(2000, true),
    componente: textoOpcional(120),
    modoFalla: textoOpcional(200),
    causas: z.array(z.string().trim().min(1).max(60)).max(10),
    causaOtra: textoOpcional(60),
    accion: textoOpcional(1000, true),
    estadoFinal: z.enum(
      ["OPERATIVO", "OPERATIVO_CON_RESTRICCIONES", "INOPERATIVO"],
      "Elige el estado final del equipo.",
    ),
    proxHorometro: z
      .string()
      .trim()
      .refine(
        (v) => v === "" || /^\d{1,7}(\.\d)?$/.test(v),
        "Un horómetro válido.",
      )
      .transform((v) => (v === "" ? null : Number(v))),
    proxTipo: textoOpcional(40),
    pendientes: z
      .array(z.string().trim().min(1).max(500))
      .max(10, "Hasta 10 pendientes."),
    generarBacklogs: z
      .string()
      .optional()
      .transform((v) => v === "on" || v === "true"),
  })
  .refine(reglaSistemas.check, reglaSistemas.error)
  .refine(reglaParadaOtro.check, reglaParadaOtro.error)
  .refine(reglaDemoraOtro.check, reglaDemoraOtro.error)
  .refine(reglaResponsable.check, reglaResponsable.error);
export type CerrarOtEntrada = z.output<typeof cerrarOtSchema>;

// V°B°: aprobar no exige nota; observar sí (qué debe corregir).
export const vbSchema = z
  .object({
    intervencionId: z.uuid(),
    aprobar: z.enum(["si", "no"]).transform((v) => v === "si"),
    nota: textoOpcional(1000, true),
    clave,
  })
  .refine((d) => d.aprobar || (d.nota?.length ?? 0) >= 5, {
    path: ["nota"],
    message: "Escribe qué debe corregir (mínimo 5 caracteres).",
  });
export type VbEntrada = z.output<typeof vbSchema>;

// Filtros de la URL: lo inválido se ignora (la página usa el valor por defecto).
export const fechaUrl = z.string().refine(esFechaISO);
export const mesUrl = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
  .refine((m) => esFechaISO(`${m}-01`));

// Consulta de la lista (URL, GET y llave de React Query): lo raro cae en su valor por defecto. `fecha` y
// `mes` sin valor = el día de hoy (lo decide el servidor, con la hora de Perú).
export const consultaIntervencionesSchema = z.object({
  vista: z
    .enum(Object.keys(VISTAS_LISTA) as [VistaLista, ...VistaLista[]])
    .catch("registro"),
  modo: z.enum(["dia", "mes", "todas"]).catch("dia"),
  fecha: fechaUrl.optional().catch(undefined),
  mes: mesUrl.optional().catch(undefined),
  motivo: z.enum(MOTIVOS_LISTA).optional().catch(undefined),
  q: z
    .string()
    .transform((v) => sanearBusqueda(v) ?? "")
    .catch(""),
  tabla: z.literal("1").optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(100_000).catch(1),
});
export type ConsultaIntervenciones = z.output<
  typeof consultaIntervencionesSchema
>;
export const CLAVES_CONSULTA_INTERVENCIONES = Object.keys(
  consultaIntervencionesSchema.shape,
);

export const leerConsultaIntervenciones = (
  fuente: ParamsUrl | URLSearchParams,
) => consultaIntervencionesSchema.parse(valoresUrl(fuente));

// A la URL (y al GET) solo lo que no es el valor por defecto.
export function consultaIntervencionesAParams(
  c: ConsultaIntervenciones,
): Record<string, string> {
  const p: Record<string, string> = {};
  if (c.vista !== "registro") p.vista = c.vista;
  if (c.modo !== "dia") p.modo = c.modo;
  if (c.fecha) p.fecha = c.fecha;
  if (c.mes) p.mes = c.mes;
  if (c.motivo) p.motivo = c.motivo;
  if (c.q) p.q = c.q;
  if (c.tabla) p.tabla = c.tabla;
  if (c.pagina !== 1) p.pagina = String(c.pagina);
  return p;
}
