"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { LIMITES_IMPORTACION } from "@/modules/equipos/domain/importacion";
import {
  backlogDesdeHallazgo,
  cerrarIntervencion,
  iniciarIntervencion,
  importarIntervenciones,
  registrarIntervencion,
  editarIntervencion,
  darVbIntervencion,
  eliminarIntervencion,
  cerrarOtConReporte,
  type ResumenImportacion,
} from "@/modules/intervenciones/application/casos-uso";
import {
  backlogHallazgoSchema,
  cerrarSchema,
  cerrarOtSchema,
  editarSchema,
  iniciarSchema,
  registrarSchema,
  vbSchema,
} from "@/modules/intervenciones/application/esquemas";
import { MAX_FOTOS_INTERVENCION } from "@/modules/intervenciones/domain/revision-intervencion";
import { reposIntervenciones } from "@/modules/intervenciones/infrastructure";
import { MAX_BYTES_IMAGEN } from "@/modules/trabajos/domain/fotos";
import type { DomainError } from "@/shared/kernel/errors";
import type { Result } from "@/shared/kernel/result";
import { mensajeError } from "../mensajes";

export type EstadoIntervencion = {
  error?: string;
  exito?: string;
  // La parada se cruza con otra: el formulario pide confirmarlo.
  cruce?: boolean;
  errores?: Record<string, string | undefined>;
  valores?: Record<string, string>;
};

const valoresDe = (fd: FormData, campos: string[]) =>
  Object.fromEntries(campos.map((c) => [c, String(fd.get(c) ?? "")]));

const primerError = (e: z.ZodError) =>
  Object.fromEntries(
    Object.entries(z.flattenError(e).fieldErrors).map(([k, v]) => [
      k,
      (v as string[] | undefined)?.[0],
    ]),
  );

// Mismo texto clave en la app y en la base.
const MENSAJES: Record<string, string> = {
  salida_antes: "La salida debe ser posterior a la hora de parada.",
  horometro_baja: "El horómetro de salida no puede ser menor que el de parada.",
  duplicado: "Ya hay una parada de este equipo con el mismo motivo y hora.",
  cruce:
    "Se cruza con otra parada del mismo equipo. Revisa las horas o marca «Confirmo el cruce».",
  fecha_futura: "La fecha y hora no pueden ser posteriores a ahora.",
  fotos_maximo: `Máximo ${MAX_FOTOS_INTERVENCION} fotos por parada.`,
  foto_no_valida: "Solo fotos JPG, PNG o WEBP de hasta 2 MB.",
  subida_fallida: "No se pudo subir la foto. Inténtalo de nuevo.",
  equipo_no_valido: "El equipo ya no está disponible. Recarga la página.",
  motivo_no_valido: "El motivo ya no está activo. Elige otro.",
  responsable_no_valido: "Esa persona ya no está activa. Elige otra.",
  area_no_valida: "El área ya no está activa. Elige otra.",
  intervencion_no_valida: "Esta intervención ya tiene backlog o no tiene hallazgo.",
  horas_reales:
    "El tiempo real debe ser mayor que cero y no puede superar el tiempo entre parada y salida.",
  tipo_no_valido: "Marca el tipo de parada.",
  motivo_otro: "Escribe cuál es el otro motivo de parada.",
  lugar_no_valido: "Elige el lugar de intervención.",
  frente_no_valido: "Elige el proyecto o frente de trabajo.",
  supervisor_no_valido:
    "Elige un supervisor activo que no sea el responsable ni quien registra.",
  sin_sistema: "Marca al menos un sistema intervenido.",
  tareas: "Describe entre 1 y 12 trabajos realizados.",
  materiales: "El formato admite hasta 10 materiales: agrupa algunos.",
  sin_firma:
    "Falta la firma en el perfil (menú de tu nombre → Mi firma). Sin firma no se puede guardar el reporte.",
  vb_no_pendiente: "Este reporte ya no está pendiente de tu V°B°.",
  vb_propio: "No puedes dar V°B° a un reporte tuyo.",
  nota_obligatoria: "Escribe qué debe corregir (mínimo 5 caracteres).",
  analisis_obligatorio:
    "En correctivos (MCI / MCP) el análisis de falla es obligatorio: escribe el síntoma y marca la causa raíz.",
  equipo_sin_engrase: "Este equipo no aplica a engrase: cambia el motivo o quita el bloque de engrase.",
  grasa_no_valida: "Elige un tipo de grasa activo.",
  sin_puntos: "El equipo no tiene puntos de engrase configurados (Engrase → plan del equipo).",
  fecha_anterior: "Ya hay un engrase posterior a esta fecha en el control diario.",
  horometro_menor: "El horómetro es menor que el del último engrase.",
  sin_ot: "El backlog no tiene una OT abierta.",
  no_responsable: "Solo el técnico responsable de la OT, un supervisor o el planificador pueden cerrarla.",
  fecha_antes_observacion: "La salida no puede ser antes de la fecha en que se observó el backlog.",
  "no autorizado": "Solo el responsable, quien la registró o el planificador pueden hacer esto.",
};

function errorIntervencion(e: DomainError): EstadoIntervencion {
  const duplicado = e.code === "CONFLICT" && e.message.includes("duplicado");
  return {
    cruce: e.message === "cruce" || undefined,
    error: mensajeError(e, {
      VALIDATION: MENSAJES[e.message],
      FORBIDDEN: MENSAJES[e.message],
      CONFLICT: duplicado
        ? MENSAJES.duplicado
        : MENSAJES[e.message] ??
          "Otra persona cambió esta intervención mientras trabajabas. Cierra y recarga la página.",
    }),
  };
}

function terminar(
  r: Result<unknown>,
  valores: Record<string, string>,
  exito: string,
): EstadoIntervencion {
  if (!r.ok) return { valores, ...errorIntervencion(r.error) };
  refresh();
  return { exito };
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

export async function iniciarAction(
  _previo: EstadoIntervencion,
  fd: FormData,
): Promise<EstadoIntervencion> {
  const valores = valoresDe(fd, [
    "equipoId",
    "motivoId",
    "tipoParada",
    "turno",
    "lugarId",
    "frenteId",
    "inicio",
    "horometroInicio",
    "responsableId",
    "responsableExterno",
    "sintoma",
    "confirmarCruce",
    "clave",
  ]);
  const datos = iniciarSchema.safeParse(valores);
  if (!datos.success) return { errores: primerError(datos.error), valores };
  const fotos = await fotosDe(fd);
  if (!fotos.ok) return { valores, error: fotos.error };
  const r = await iniciarIntervencion(
    await obtenerActor(),
    datos.data,
    fotos.bytes,
    await reposIntervenciones(),
  );
  if (!r.ok) return { valores, ...errorIntervencion(r.error) };
  redirect(`/intervenciones/${r.value.id}`);
}

// Campos sueltos del F-40 (las filas van aparte, en JSON, para volver a llenar el formulario si hay error).
const CAMPOS_F40 = [
  "fin",
  "horometroFin",
  "horasReales",
  "tipoParada",
  "motivoId",
  "motivoOtro",
  "turno",
  "lugarId",
  "frenteId",
  "areaParadaId",
  "areaDemoraId",
  "supervisorId",
  "sistemaOtro",
  "observaciones",
  "hallazgo",
  "confirmarCruce",
  "clave",
];

const textos = (fd: FormData, campo: string) => fd.getAll(campo).map((v) => String(v));

// Filas del formulario: se descartan las que vienen totalmente vacías.
function filas<T extends Record<string, string>>(fd: FormData, campos: Record<keyof T, string>): T[] {
  const columnas = Object.entries(campos).map(([k, c]) => [k, textos(fd, c as string)] as const);
  const n = Math.max(0, ...columnas.map(([, v]) => v.length));
  return Array.from({ length: n }, (_, i) =>
    Object.fromEntries(columnas.map(([k, v]) => [k, v[i] ?? ""])) as T,
  ).filter((f) => Object.values(f).some((v) => v.trim() !== ""));
}

function leerF40(fd: FormData, extra: string[]) {
  const valores = valoresDe(fd, [...extra, ...CAMPOS_F40]);
  const tareas = filas<{ descripcion: string; tecnico: string; hh: string }>(fd, {
    descripcion: "tareaDescripcion",
    tecnico: "tareaTecnico",
    hh: "tareaHh",
  });
  const materiales = filas<{ material: string; cantidad: string; unidad: string; observacion: string }>(
    fd,
    { material: "material", cantidad: "materialCantidad", unidad: "materialUnidad", observacion: "materialObs" },
  );
  const sistemas = textos(fd, "sistemas").filter(Boolean);
  // Una etapa y una descripción por foto enviada (el navegador quita las vacías).
  const etapas = textos(fd, "fotoEtapa");
  const descripciones = textos(fd, "fotoDescripcion");
  const fotosMeta = etapas.map((etapa, i) => ({ etapa, descripcion: descripciones[i] ?? "" }));
  const quitarFotos = textos(fd, "quitarFotos");
  // El bloque de engrase solo se envía con motivo ENGRASE.
  const engrase = fd.has("engraseGrasaId")
    ? {
        tipoGrasaId: String(fd.get("engraseGrasaId") ?? ""),
        completo: fd.get("engraseCompleto") === "on",
        observacion: String(fd.get("engraseObs") ?? ""),
      }
    : null;
  const objeto = { ...valores, tareas, materiales, sistemas, fotosMeta, quitarFotos, engrase };
  return {
    objeto,
    valores: {
      ...valores,
      tareas: JSON.stringify(tareas),
      materiales: JSON.stringify(materiales),
      sistemas: JSON.stringify(sistemas),
    },
  };
}

export async function cerrarAction(
  _previo: EstadoIntervencion,
  fd: FormData,
): Promise<EstadoIntervencion> {
  const { objeto, valores } = leerF40(fd, ["intervencionId"]);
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
  return terminar(r, valores, "Reporte guardado. Pasa al V°B° del supervisor.");
}

export async function registrarAction(
  _previo: EstadoIntervencion,
  fd: FormData,
): Promise<EstadoIntervencion> {
  const { objeto, valores } = leerF40(fd, [
    "equipoId",
    "inicio",
    "horometroInicio",
    "responsableId",
    "responsableExterno",
  ]);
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
  redirect(`/intervenciones/${r.value.id}`);
}

export async function editarAction(
  _previo: EstadoIntervencion,
  fd: FormData,
): Promise<EstadoIntervencion> {
  const { objeto, valores } = leerF40(fd, ["intervencionId", "version"]);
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
  return terminar(r, valores, "Reporte corregido. Vuelve al V°B° del supervisor.");
}

export async function cerrarOtAction(
  _previo: EstadoIntervencion,
  fd: FormData,
): Promise<EstadoIntervencion> {
  const { objeto, valores } = leerF40(fd, [
    "backlogId",
    "inicio",
    "horometroInicio",
    "responsableId",
    "responsableExterno",
    "sintoma",
    "componente",
    "modoFalla",
    "causaOtra",
    "accion",
    "estadoFinal",
    "proxHorometro",
    "proxTipo",
    "generarBacklogs",
  ]);
  const datos = cerrarOtSchema.safeParse({
    ...objeto,
    causas: textos(fd, "causas"),
    pendientes: textos(fd, "pendiente").map((t) => t.trim()).filter(Boolean),
  });
  if (!datos.success) return { errores: primerError(datos.error), valores };
  const fotos = await fotosDe(fd);
  if (!fotos.ok) return { valores, error: fotos.error };
  const r = await cerrarOtConReporte(await obtenerActor(), datos.data, fotos.bytes, await reposIntervenciones());
  if (!r.ok) return { valores, ...errorIntervencion(r.error) };
  redirect(`/intervenciones/${r.value.id}`);
}

export async function vbAction(
  _previo: EstadoIntervencion,
  fd: FormData,
): Promise<EstadoIntervencion> {
  const valores = valoresDe(fd, ["intervencionId", "aprobar", "nota", "clave"]);
  const datos = vbSchema.safeParse(valores);
  if (!datos.success) return { errores: primerError(datos.error), valores };
  const r = await darVbIntervencion(await obtenerActor(), datos.data, await reposIntervenciones());
  return terminar(r, valores, datos.data.aprobar ? "V°B° dado." : "Reporte observado.");
}

export async function eliminarAction(
  _previo: EstadoIntervencion,
  fd: FormData,
): Promise<EstadoIntervencion> {
  const id = z.uuid().safeParse(fd.get("intervencionId"));
  if (!id.success) return { error: "Recarga la página e inténtalo de nuevo." };
  const r = await eliminarIntervencion(await obtenerActor(), id.data, await reposIntervenciones());
  if (!r.ok) return errorIntervencion(r.error);
  redirect("/intervenciones");
}

export async function backlogHallazgoAction(
  _previo: EstadoIntervencion,
  fd: FormData,
): Promise<EstadoIntervencion> {
  const valores = valoresDe(fd, ["intervencionId", "componente", "criticidad"]);
  const datos = backlogHallazgoSchema.safeParse(valores);
  if (!datos.success) return { errores: primerError(datos.error), valores };
  const r = await backlogDesdeHallazgo(
    await obtenerActor(),
    datos.data,
    await reposIntervenciones(),
  );
  return terminar(r, valores, "Backlog creado en la bandeja de trabajos.");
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
