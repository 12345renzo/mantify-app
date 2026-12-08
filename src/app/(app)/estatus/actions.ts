"use server";

import { z } from "zod";
import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import {
  agregarEquiposNuevos,
  cerrarReporte,
  crearReporte,
  reabrirReporte,
  eliminarBorrador,
  guardarEquipo,
  guardarObservaciones,
} from "@/modules/estatus/application/casos-uso";
import {
  capturaSchema,
  cierreSchema,
  reaperturaSchema,
  nuevoReporteSchema,
  observacionesSchema,
  reporteIdSchema,
} from "@/modules/estatus/application/esquemas";
import { reposEstatus } from "@/modules/estatus/infrastructure";
import type { DomainError } from "@/shared/kernel/errors";
import type { Result } from "@/shared/kernel/result";
import { mensajeError } from "../mensajes";

export type EstadoEstatus = {
  error?: string;
  exito?: string;
  ir?: string;
  aviso?: boolean;
  errores?: Record<string, string | undefined>;
  // Ya hay un reporte en esa fecha: la pantalla ofrece abrirlo.
  existe?: string;
};

// Mismo texto clave en la app y en la base.
const MENSAJES: Record<string, string> = {
  fecha_futura: "No se puede crear un reporte con fecha futura.",
  fecha_obligatoria: "Elige la fecha.",
  maestro_vacio:
    "No hay equipos activos incluidos en Estatus de equipos. Revísalos en el módulo Equipos.",
  estado_no_valido: "Estado no válido",
  ubicacion_inactiva: "Esa ubicación está desactivada. Elige otra.",
  ubicacion_no_valida: "Elige una ubicación de la lista.",
  ubicacion_larga: "La ubicación admite máximo 80 caracteres.",
  sin_equipos: "El reporte no tiene equipos.",
  datos_faltantes: "Hay equipos parados sin motivo o sin horas. Revísalos en Captura.",
  vb_no_valido: "Esa persona ya no es un supervisor activo. Elige otra.",
  vb_sin_firma: "Esa persona no tiene firma registrada. Elige otra o cierra sin firma.",
  autorizacion_obligatoria: "Confirma que tienes autorización para usar la firma de esta persona.",
  motivo_obligatorio: "Escribe el motivo (mínimo 5 caracteres).",
  motivo_largo: "Máximo 500 caracteres.",
};

// Errores de la base que van debajo de su campo.
const CAMPO_ERROR: Record<string, string> = {
  vb_no_valido: "vbPersonaId",
  vb_sin_firma: "vbPersonaId",
  autorizacion_obligatoria: "autorizado",
  motivo_obligatorio: "motivo",
  motivo_largo: "motivo",
};

const CONFLICTOS: Record<string, string> = {
  reporte_cerrado: "Este reporte ya se cerró: no se puede editar. Recarga la página.",
  reporte_no_cerrado: "Este reporte ya se reabrió. Recarga la página.",
  fue_reabierto: "Este borrador ya se reabrió una vez: queda en la auditoría y no se puede eliminar.",
};

const texto = (e: DomainError) =>
  mensajeError(e, {
    VALIDATION: MENSAJES[e.message],
    CONFLICT: CONFLICTOS[e.message],
    NOT_FOUND: "Ese reporte o equipo ya no existe. Recarga la página.",
  });

const primerError = (e: z.ZodError) =>
  Object.fromEntries(
    Object.entries(z.flattenError(e).fieldErrors).map(([k, v]) => [
      k,
      (v as string[] | undefined)?.[0],
    ]),
  );

export async function crearReporteAction(
  _previo: EstadoEstatus,
  fd: FormData,
): Promise<EstadoEstatus> {
  const datos = nuevoReporteSchema.safeParse({ fecha: String(fd.get("fecha") ?? "") });
  if (!datos.success) return { errores: primerError(datos.error) };
  const r = await crearReporte(await obtenerActor(), datos.data, await reposEstatus());
  if (!r.ok) {
    if (r.error.code === "CONFLICT") return { existe: datos.data.fecha };
    if (r.error.message === "fecha_futura") return { errores: { fecha: MENSAJES.fecha_futura } };
    return { error: texto(r.error) };
  }
  return {
    exito: "Borrador creado. Los cambios se guardan solos.",
    aviso: true,
    ir: `/estatus/${datos.data.fecha}`,
  };
}

// Autoguardado de un equipo: recibe el objeto, no un formulario. Devuelve los errores por campo.
export async function guardarEquipoAction(
  entrada: unknown,
): Promise<{ error?: string; errores?: Record<string, string | undefined> }> {
  const datos = capturaSchema.safeParse(entrada);
  if (!datos.success) return { errores: primerError(datos.error) };
  const r = await guardarEquipo(await obtenerActor(), datos.data, await reposEstatus());
  return r.ok ? {} : { error: texto(r.error) };
}

export async function guardarObservacionesAction(
  entrada: unknown,
): Promise<{ error?: string }> {
  const datos = observacionesSchema.safeParse(entrada);
  if (!datos.success) return { error: primerError(datos.error).texto ?? "Revisa el texto." };
  const r = await guardarObservaciones(await obtenerActor(), datos.data, await reposEstatus());
  return r.ok ? {} : { error: texto(r.error) };
}

export async function agregarNuevosAction(
  _previo: EstadoEstatus,
  fd: FormData,
): Promise<EstadoEstatus> {
  const datos = reporteIdSchema.safeParse({ reporteId: String(fd.get("reporteId") ?? "") });
  if (!datos.success) return { error: "Recarga la página." };
  const r = await agregarEquiposNuevos(
    await obtenerActor(),
    datos.data.reporteId,
    await reposEstatus(),
  );
  if (!r.ok) return { error: texto(r.error) };
  return {
    exito:
      r.value === 0
        ? "No hay equipos nuevos: todos los activos ya están en el reporte."
        : `${r.value} equipo(s) agregado(s) como OPERATIVO.`,
    aviso: true,
  };
}

export async function eliminarBorradorAction(
  _previo: EstadoEstatus,
  fd: FormData,
): Promise<EstadoEstatus> {
  const datos = reporteIdSchema.safeParse({ reporteId: String(fd.get("reporteId") ?? "") });
  if (!datos.success) return { error: "Recarga la página." };
  const r = await eliminarBorrador(await obtenerActor(), datos.data.reporteId, await reposEstatus());
  if (!r.ok) return { error: texto(r.error) };
  return { exito: "Borrador eliminado.", aviso: true, ir: "/estatus" };
}

function resultado(r: Result<void>, exito: string): EstadoEstatus {
  if (r.ok) return { exito, aviso: true };
  const campo = CAMPO_ERROR[r.error.message];
  return campo ? { errores: { [campo]: MENSAJES[r.error.message] } } : { error: texto(r.error) };
}

export async function cerrarReporteAction(
  _previo: EstadoEstatus,
  fd: FormData,
): Promise<EstadoEstatus> {
  const actor = await obtenerActor();
  const datos = cierreSchema(actor?.personaId ?? null).safeParse({
    reporteId: String(fd.get("reporteId") ?? ""),
    vbPersonaId: String(fd.get("vbPersonaId") ?? ""),
    autorizado: String(fd.get("autorizado") ?? ""),
  });
  if (!datos.success) return { errores: primerError(datos.error) };
  const r = await cerrarReporte(actor, datos.data, await reposEstatus());
  return resultado(r, "Día cerrado y guardado en el historial.");
}

export async function reabrirReporteAction(
  _previo: EstadoEstatus,
  fd: FormData,
): Promise<EstadoEstatus> {
  const datos = reaperturaSchema.safeParse({
    reporteId: String(fd.get("reporteId") ?? ""),
    motivo: String(fd.get("motivo") ?? ""),
  });
  if (!datos.success) return { errores: primerError(datos.error) };
  const r = await reabrirReporte(await obtenerActor(), datos.data, await reposEstatus());
  return resultado(r, "Reporte reabierto. Queda en la auditoría.");
}
