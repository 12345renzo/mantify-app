import { z } from "zod";
import { esFechaISO } from "@/shared/kernel/fechas";
import { sanearBusqueda, valoresUrl, type ParamsUrl } from "@/shared/kernel/pagina";
import {
  CODIGO_VALIDO,
  ESTADOS_OPERATIVOS,
  normalizarCodigo,
} from "../domain/equipo";
import { parsearHorometro } from "../domain/horometro";

const SIN_CONTROL = /^[^\p{Cc}]*$/u;

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${max} caracteres.`)
    .regex(SIN_CONTROL, "Tiene caracteres no permitidos.")
    .transform((v) => v || null);

const horometro = z
  .string()
  .transform((v) => parsearHorometro(v))
  .refine(
    (v) => v !== null,
    "Un número entre 0 y 1000000, con punto decimal (ej. 1500.5), sin comas.",
  )
  .transform((v) => v as number);

const campos = {
  codigo: z
    .string()
    .transform(normalizarCodigo)
    .refine((v) => v.length > 0, "Escribe el código.")
    .refine(
      (v) => CODIGO_VALIDO.test(v),
      "Hasta 30 letras, números o . _ / - (sin espacios).",
    ),
  // El nombre (del selector o de «Otra…»): el repositorio usa la que tiene ese nombre o la crea.
  categoria: z
    .string()
    .trim()
    .min(1, "Elige una categoría o escribe una nueva en «Otra…».")
    .max(80, "Máximo 80 caracteres.")
    .regex(SIN_CONTROL, "Tiene caracteres no permitidos."),
  ubicacion: textoOpcional(80),
  marca: textoOpcional(80),
  modelo: textoOpcional(80),
  numeroSerie: textoOpcional(80),
  idExterno: textoOpcional(80),
  estadoOperativo: z.enum(
    Object.keys(ESTADOS_OPERATIVOS) as [keyof typeof ESTADOS_OPERATIVOS],
    "Elige un estado.",
  ),
  estadoMovilizacion: z.enum(["MOVILIZADO", "PENDIENTE"], "Elige un estado."),
  // ¿Entra al reporte diario de Estatus de equipos? Sin el campo (otras rutas), sí.
  incluirEnEstatus: z
    .enum(["true", "false"], "Elige una opción.")
    .default("true")
    .transform((v) => v === "true"),
};

export const crearEquipoSchema = z.object({
  ...campos,
  horometroInicial: horometro,
});
export type CrearEquipoEntrada = z.output<typeof crearEquipoSchema>;

// Al editar no se toca el horómetro: cambia solo con lecturas.
export const editarEquipoSchema = z.object({
  ...campos,
  id: z.uuid(),
  version: z.coerce.number().int().positive(),
});
export type EditarEquipoEntrada = z.output<typeof editarEquipoSchema>;
export type DatosEquipo = Omit<EditarEquipoEntrada, "id" | "version">;

export const lecturaSchema = z
  .object({
    equipoId: z.uuid(),
    valor: horometro,
    fecha: z.string().refine(esFechaISO, "Fecha no válida."),
    esCorreccion: z.enum(["true", "false"]).transform((v) => v === "true"),
    motivo: textoOpcional(300),
  })
  .refine((d) => !d.esCorreccion || (d.motivo?.length ?? 0) >= 5, {
    path: ["motivo"],
    message: "Explica el motivo (mínimo 5 caracteres).",
  });
export type LecturaEntrada = z.output<typeof lecturaSchema>;

export const movilizacionSchema = z.object({
  id: z.uuid(),
  estado: z.enum(["MOVILIZADO", "DESMOVILIZADO"]),
});
export type MovilizacionEntrada = z.output<typeof movilizacionSchema>;

export { sanearBusqueda };

// Lista de equipos (tabla compartida): lo que pide la URL, la página y el GET. Un valor raro cae en su
// valor por defecto, nunca en error (la URL se puede escribir a mano).
export const ORDENES_EQUIPO = ["codigo", "horometro", "estado"] as const;
export const consultaEquiposSchema = z.object({
  vista: z.enum(["todos", "activos", "inactivos"]).catch("activos"),
  q: z
    .string()
    .transform((v) => sanearBusqueda(v) ?? "")
    .catch(""),
  pagina: z.coerce.number().int().min(1).max(100_000).catch(1),
  orden: z.enum(ORDENES_EQUIPO).catch("codigo"),
  dir: z.enum(["asc", "desc"]).catch("asc"),
  estado: campos.estadoOperativo.optional().catch(undefined),
  categoria: z.uuid().optional().catch(undefined),
});
export type ConsultaEquipos = z.output<typeof consultaEquiposSchema>;
export const CLAVES_CONSULTA_EQUIPOS = Object.keys(consultaEquiposSchema.shape);

export const leerConsultaEquipos = (fuente: ParamsUrl | URLSearchParams) =>
  consultaEquiposSchema.parse(valoresUrl(fuente));

// A la URL (y al GET) solo lo que no es el valor por defecto.
export function consultaAParams(c: ConsultaEquipos): Record<string, string> {
  const p: Record<string, string> = {};
  if (c.vista !== "activos") p.vista = c.vista;
  if (c.q) p.q = c.q;
  if (c.pagina !== 1) p.pagina = String(c.pagina);
  if (c.orden !== "codigo") p.orden = c.orden;
  if (c.dir !== "asc") p.dir = c.dir;
  if (c.estado) p.estado = c.estado;
  if (c.categoria) p.categoria = c.categoria;
  return p;
}
