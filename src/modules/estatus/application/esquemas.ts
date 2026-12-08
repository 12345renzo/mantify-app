import { z } from "zod";
import { fecha } from "@/modules/trabajos/application/esquemas";
import {
  ESTADOS,
  esDisponible,
  leerHoras,
  MOTIVO_MAX,
  OBSERVACIONES_MAX,
  UBICACION_MAX,
} from "../domain/estados";

// Mismo esquema en el navegador (antes de guardar) y en la server action.

export const nuevoReporteSchema = z.object({ fecha }).strict();
export type NuevoReporteEntrada = z.output<typeof nuevoReporteSchema>;

const horas = z
  .string()
  .transform((v, ctx) => {
    const h = leerHoras(v);
    if (h === undefined) {
      ctx.addIssue({ code: "custom", message: "Horas no válidas: un número mayor o igual a 0." });
      return z.NEVER;
    }
    return h;
  });

// Un equipo del día (autoguardado). La base repite estado, horas ≥ 0, largos y «disponible = 0 h».
export const capturaSchema = z
  .object({
    reporteId: z.uuid("Recarga la página."),
    equipoId: z.uuid("Recarga la página."),
    estado: z.enum(ESTADOS, "Estado no válido"),
    horas,
    motivo: z.string().trim().max(MOTIVO_MAX, `Máximo ${MOTIVO_MAX} caracteres.`),
    ubicacionId: z.union([z.uuid(), z.literal("")], "Elige una ubicación de la lista."),
    ubicacionNueva: z
      .string()
      .trim()
      .max(UBICACION_MAX, `Máximo ${UBICACION_MAX} caracteres.`)
      .default(""),
  })
  .strict()
  .transform((d) => (esDisponible(d.estado) ? { ...d, horas: 0 } : d));
export type CapturaEntrada = z.output<typeof capturaSchema>;

export const observacionesSchema = z
  .object({
    reporteId: z.uuid("Recarga la página."),
    texto: z.string().trim().max(OBSERVACIONES_MAX, `Máximo ${OBSERVACIONES_MAX} caracteres.`),
  })
  .strict();
export type ObservacionesEntrada = z.output<typeof observacionesSchema>;

// Cerrar el día. El V°B° es opcional; si es de otra persona, hay que confirmar la autorización.
// `yo` = persona de quien cierra (el servidor la toma de la sesión; el navegador, de su cuenta).
export const cierreSchema = (yo: string | null) =>
  z
    .object({
      reporteId: z.uuid("Recarga la página."),
      vbPersonaId: z.union([z.uuid(), z.literal("")], "Elige una persona de la lista."),
      autorizado: z.enum(["true", ""]).default("").transform((v) => v === "true"),
    })
    .strict()
    .refine((d) => !d.vbPersonaId || d.vbPersonaId === yo || d.autorizado, {
      path: ["autorizado"],
      message: "Confirma que tienes autorización para usar la firma de esta persona.",
    });
export type CierreEntrada = z.output<ReturnType<typeof cierreSchema>>;

export const MOTIVO_REAPERTURA_MAX = 500;
export const reaperturaSchema = z
  .object({
    reporteId: z.uuid("Recarga la página."),
    motivo: z
      .string()
      .trim()
      .min(5, "Escribe el motivo (mínimo 5 caracteres).")
      .max(MOTIVO_REAPERTURA_MAX, `Máximo ${MOTIVO_REAPERTURA_MAX} caracteres.`),
  })
  .strict();
export type ReaperturaEntrada = z.output<typeof reaperturaSchema>;

export const reporteIdSchema = z.object({ reporteId: z.uuid("Recarga la página.") }).strict();
