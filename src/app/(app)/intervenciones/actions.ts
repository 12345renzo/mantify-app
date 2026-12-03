"use server";

import { z } from "zod";
import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { LIMITES_IMPORTACION } from "@/modules/equipos/domain/importacion";
import {
  cerrarIntervencion,
  importarIntervenciones,
  registrarIntervencion,
  editarIntervencion,
  darVbIntervencion,
  eliminarIntervencion,
  cerrarOtConReporte,
  type ResumenImportacion,
} from "@/modules/intervenciones/application/casos-uso";
import {
  cerrarSchema,
  cerrarOtSchema,
  editarSchema,
  registrarSchema,
  vbSchema,
} from "@/modules/intervenciones/application/esquemas";
import {
  leerF40Modo,
  valoresDe,
} from "@/modules/intervenciones/application/leer-f40";
import { MAX_FOTOS_INTERVENCION } from "@/modules/intervenciones/domain/revision-intervencion";
import { reposIntervenciones } from "@/modules/intervenciones/infrastructure";
import { MAX_BYTES_IMAGEN } from "@/modules/trabajos/domain/fotos";
import type { DomainError } from "@/shared/kernel/errors";
import type { Result } from "@/shared/kernel/result";
import { mensajeError } from "../mensajes";
import { MENSAJES } from "./mensajes-f40";

export type EstadoIntervencion = {
  error?: string;
  exito?: string;
  // La parada se cruza con otra: el formulario pide confirmarlo.
  cruce?: boolean;
  errores?: Record<string, string | undefined>;
  valores?: Record<string, string>;
  // A dónde ir después de guardar (cerrar OT va al detalle de la nueva intervención).
  ir?: string;
  // Mostrar `exito` como aviso flotante (el modal ya se cerró).
  aviso?: boolean;
};

const primerError = (e: z.ZodError) =>
  Object.fromEntries(
    Object.entries(z.flattenError(e).fieldErrors).map(([k, v]) => [
      k,
      (v as string[] | undefined)?.[0],
    ]),
  );

// Errores que se pueden atribuir a un campo: van debajo de ese campo (los demás, al pie del modal).
const CAMPO_ERROR: Record<string, string> = {
  salida_antes: "fin",
  fecha_futura: "fin",
  fecha_antes_observacion: "fin",
  horometro_baja: "horometroFin",
  horometro_diferencia_minima: "horometroFin",
  horometro_diferencia_maxima: "horometroFin",
  horas_reales: "horasReales",
  equipo_no_valido: "equipoId",
  motivo_no_valido: "motivoId",
  motivo_otro: "motivoOtro",
  tipo_no_valido: "tipoParada",
  area_no_valida: "areaParada",
  area_parada_otro: "areaParadaOtro",
  area_demora_otro: "areaDemoraOtro",
  responsable_no_valido: "responsableExterno",
  supervisor_no_valido: "supervisorId",
  supervisor_sin_firma: "supervisorId",
  sin_sistema: "sistemas",
  tareas: "tareas",
  materiales: "materiales",
  grasa_no_valida: "engrase",
  analisis_obligatorio: "sintoma",
  nota_obligatoria: "nota",
};

function errorIntervencion(e: DomainError): EstadoIntervencion {
  const campo = e.code === "VALIDATION" ? CAMPO_ERROR[e.message] : undefined;
  if (campo && MENSAJES[e.message]) {
    return { errores: { [campo]: MENSAJES[e.message] } };
  }
  const duplicado = e.code === "CONFLICT" && e.message.includes("duplicado");
  return {
    cruce: e.message === "cruce" || undefined,
    error: mensajeError(e, {
      VALIDATION: MENSAJES[e.message],
      FORBIDDEN: MENSAJES[e.message],
      CONFLICT: duplicado
        ? MENSAJES.duplicado
        : (MENSAJES[e.message] ??
          "Otra persona cambió esta intervención mientras trabajabas. Cierra y recarga la página."),
    }),
  };
}

function terminar(
  r: Result<unknown>,
  valores: Record<string, string>,
  exito: string,
): EstadoIntervencion {
  if (!r.ok) return { valores, ...errorIntervencion(r.error) };
  // Sin refresh() aquí: el modal se cerraría recién al volver a armar toda la página. Lo refresca el
  // navegador al cerrar (useAccionModal con `refrescar`). El aviso sale al cerrarse el modal.
  return { exito, aviso: true };
}

async function fotosDe(
  fd: FormData,
): Promise<{ ok: true; bytes: Uint8Array[] } | { ok: false; error: string }> {
  const archivos = fd
    .getAll("fotos")
    .filter((f): f is File => f instanceof File && f.size > 0);
  if (archivos.length > MAX_FOTOS_INTERVENCION) {
    return { ok: false, error: MENSAJES.fotos_maximo };
  }
  if (archivos.some((f) => f.size > MAX_BYTES_IMAGEN)) {
    return { ok: false, error: MENSAJES.foto_no_valida };
  }
  return {
    ok: true,
    bytes: await Promise.all(
      archivos.map(async (f) => new Uint8Array(await f.arrayBuffer())),
    ),
  };
}

export async function cerrarAction(
  _previo: EstadoIntervencion,
  fd: FormData,
): Promise<EstadoIntervencion> {
  const { objeto, valores } = leerF40Modo(fd, "cerrar");
  const datos = cerrarSchema.safeParse(objeto);
  if (!datos.success) return { errores: primerError(datos.error), valores };
  const fotos = await fotosDe(fd);
  if (!fotos.ok) return { valores, error: fotos.error };
  const r = await cerrarIntervencion(
    await obtenerActor(),
    datos.data,
    fotos.bytes,
    await reposIntervenciones(),
  );
  return terminar(
    r,
    valores,
    "Intervención cerrada correctamente. Pasa al V°B° del supervisor.",
  );
}

export async function registrarAction(
  _previo: EstadoIntervencion,
  fd: FormData,
): Promise<EstadoIntervencion> {
  const { objeto, valores } = leerF40Modo(fd, "registrar");
  const datos = registrarSchema.safeParse(objeto);
  if (!datos.success) return { errores: primerError(datos.error), valores };
  const fotos = await fotosDe(fd);
  if (!fotos.ok) return { valores, error: fotos.error };
  const r = await registrarIntervencion(
    await obtenerActor(),
    datos.data,
    fotos.bytes,
    await reposIntervenciones(),
  );
  if (!r.ok) return { valores, ...errorIntervencion(r.error) };
  // No se abre el detalle: el modal se cierra, sale el aviso con el código y la lista se actualiza por detrás.
  return {
    exito: `Intervención ${r.value.codigo} registrada correctamente.`,
    aviso: true,
  };
}

export async function editarAction(
  _previo: EstadoIntervencion,
  fd: FormData,
): Promise<EstadoIntervencion> {
  const { objeto, valores } = leerF40Modo(fd, "editar");
  const datos = editarSchema.safeParse(objeto);
  if (!datos.success) return { errores: primerError(datos.error), valores };
  const fotos = await fotosDe(fd);
  if (!fotos.ok) return { valores, error: fotos.error };
  const r = await editarIntervencion(
    await obtenerActor(),
    datos.data,
    fotos.bytes,
    await reposIntervenciones(),
  );
  return terminar(
    r,
    valores,
    "Intervención actualizada correctamente. Vuelve al V°B° del supervisor.",
  );
}

export async function cerrarOtAction(
  _previo: EstadoIntervencion,
  fd: FormData,
): Promise<EstadoIntervencion> {
  const { objeto, valores } = leerF40Modo(fd, "ot");
  const datos = cerrarOtSchema.safeParse(objeto);
  if (!datos.success) return { errores: primerError(datos.error), valores };
  const fotos = await fotosDe(fd);
  if (!fotos.ok) return { valores, error: fotos.error };
  const r = await cerrarOtConReporte(
    await obtenerActor(),
    datos.data,
    fotos.bytes,
    await reposIntervenciones(),
  );
  if (!r.ok) return { valores, ...errorIntervencion(r.error) };
  // Sin redirect() en el servidor: haría esperar hasta armar toda la página de detalle. El navegador
  // navega con `ir` (useAccionModal) y la página se muestra por partes.
  return {
    exito: "Reporte guardado correctamente. La OT quedó cerrada.",
    aviso: true,
    ir: `/intervenciones/${r.value.id}`,
  };
}

export async function vbAction(
  _previo: EstadoIntervencion,
  fd: FormData,
): Promise<EstadoIntervencion> {
  const valores = valoresDe(fd, ["intervencionId", "aprobar", "nota", "clave"]);
  const datos = vbSchema.safeParse(valores);
  if (!datos.success) return { errores: primerError(datos.error), valores };
  const r = await darVbIntervencion(
    await obtenerActor(),
    datos.data,
    await reposIntervenciones(),
  );
  return terminar(
    r,
    valores,
    datos.data.aprobar
      ? "V°B° dado correctamente."
      : "Reporte observado: vuelve al técnico para corregir.",
  );
}

export async function eliminarAction(
  _previo: EstadoIntervencion,
  fd: FormData,
): Promise<EstadoIntervencion> {
  const id = z.uuid().safeParse(fd.get("intervencionId"));
  if (!id.success) return { error: "Recarga la página e inténtalo de nuevo." };
  const r = await eliminarIntervencion(
    await obtenerActor(),
    id.data,
    await reposIntervenciones(),
  );
  if (!r.ok) return errorIntervencion(r.error);
  // Sin redirect(): el navegador vuelve a la lista y muestra el aviso.
  return {
    exito: "Intervención eliminada correctamente.",
    aviso: true,
    ir: "/intervenciones",
  };
}

export type EstadoImportacion = {
  error?: string;
  resumen?: ResumenImportacion;
};

const MENSAJES_ARCHIVO: Record<string, string> = {
  ARCHIVO_GRANDE: "El archivo pasa de 2 MB.",
  NO_XLSX: "El archivo no es un Excel .xlsx.",
  ZIP_SOSPECHOSO: "El archivo no es un Excel válido.",
  XLSX_DANADO: "No se pudo leer el Excel. Guárdalo de nuevo como .xlsx.",
  VACIO: "El archivo no tiene filas debajo del encabezado.",
  DEMASIADAS_FILAS: `Máximo ${LIMITES_IMPORTACION.filas} filas por archivo.`,
  COLUMNAS:
    "Faltan columnas. Debe ser el formato 'Respuestas de formulario' (Código, Motivo de parada, Fecha y hora de parada y de salida, Horómetro de parada y de salida, Descripción, Responsable) o el de Mantify (ID_IMPORTACION opcional).",
};

export async function importarAction(
  _previo: EstadoImportacion,
  fd: FormData,
): Promise<EstadoImportacion> {
  const archivo = fd.get("archivo");
  if (!(archivo instanceof File) || archivo.size === 0) {
    return { error: "Elige un archivo .xlsx." };
  }
  // El tamaño se revisa antes de leerlo en memoria.
  if (archivo.size > LIMITES_IMPORTACION.bytes) {
    return { error: MENSAJES_ARCHIVO.ARCHIVO_GRANDE };
  }
  const r = await importarIntervenciones(
    await obtenerActor(),
    new Uint8Array(await archivo.arrayBuffer()),
    await reposIntervenciones(),
  );
  if (!r.ok) {
    return {
      error:
        (r.error.code === "VALIDATION" && MENSAJES_ARCHIVO[r.error.message]) ||
        mensajeError(r.error),
    };
  }
  // Sin refresh: el resumen se ve en el modal y la lista se recarga al cerrarlo.
  return { resumen: r.value };
}
