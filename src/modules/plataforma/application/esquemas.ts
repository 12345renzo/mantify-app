import { z } from "zod";
import { sanearBusqueda, valoresUrl, type ParamsUrl } from "@/shared/kernel/pagina";
import { ESTADOS_MEMBRESIA } from "../domain/estado-membresia";

// Texto opcional de formulario: "" llega como null.
const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

// Campos del formulario de empresa, en el orden en que los lee la action (y el navegador para validar).
export const CAMPOS_EMPRESA = [
  "nombre",
  "razonSocial",
  "ruc",
  "correoContacto",
  "planId",
  "diasGracia",
];

export const crearEmpresaSchema = z.object({
  nombre: z.string().trim().min(2, "Escribe el nombre comercial.").max(120),
  razonSocial: z
    .string()
    .trim()
    .min(2, "Escribe la razón social.")
    .max(160, "Máximo 160 caracteres."),
  ruc: z
    .string()
    .trim()
    .regex(/^\d{11}$/, "El RUC debe tener 11 dígitos."),
  // Ahí llegan los avisos de vencimiento: obligatorio.
  correoContacto: z
    .string()
    .trim()
    .min(1, "Escribe el correo de contacto.")
    .pipe(z.email("Correo no válido.").max(160, "Máximo 160 caracteres.")),
  planId: z.uuid("Elige un plan."),
  diasGracia: z.coerce
    .number()
    .int()
    .min(0, "Entre 0 y 30 días.")
    .max(30, "Entre 0 y 30 días."),
});
export type CrearEmpresaEntrada = z.output<typeof crearEmpresaSchema>;

export const editarEmpresaSchema = crearEmpresaSchema
  .omit({ planId: true })
  .extend({ empresaId: z.uuid() });
export type EditarEmpresaEntrada = z.output<typeof editarEmpresaSchema>;

export const renovarEmpresaSchema = z.object({
  empresaId: z.uuid(),
  planId: z.uuid("Elige un plan."),
  referencia: opcional(80),
});
export type RenovarEmpresaEntrada = z.output<typeof renovarEmpresaSchema>;

export const darDeBajaSchema = z.object({ empresaId: z.uuid() });
export type DarDeBajaEntrada = z.output<typeof darDeBajaSchema>;

export const cambiarPrecioSchema = z.object({
  planId: z.uuid(),
  precioMensual: z.coerce
    .number("Escribe un monto.")
    .positive("El precio debe ser mayor que 0.")
    .max(100_000)
    .multipleOf(0.01, "Máximo dos decimales."),
});
export type CambiarPrecioEntrada = z.output<typeof cambiarPrecioSchema>;

// Lista de empresas (tabla compartida). Un valor raro cae en su valor por defecto.
export const consultaEmpresasSchema = z.object({
  q: z
    .string()
    .transform((v) => sanearBusqueda(v) ?? "")
    .catch(""),
  estado: z.enum(ESTADOS_MEMBRESIA).optional().catch(undefined),
  plan: z.uuid().optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(100_000).catch(1),
  orden: z.enum(["nombre", "vence", "estado"]).catch("nombre"),
  dir: z.enum(["asc", "desc"]).catch("asc"),
});
export type ConsultaEmpresas = z.output<typeof consultaEmpresasSchema>;
export const CLAVES_CONSULTA_EMPRESAS = Object.keys(consultaEmpresasSchema.shape);

export const leerConsultaEmpresas = (f: ParamsUrl | URLSearchParams): ConsultaEmpresas =>
  consultaEmpresasSchema.parse(valoresUrl(f));

const POR_DEFECTO = consultaEmpresasSchema.parse({});
export function consultaEmpresasAParams(k: ConsultaEmpresas): Record<string, string> {
  return Object.fromEntries(
    Object.entries(k)
      .filter(([c, x]) => x !== undefined && x !== "" && x !== POR_DEFECTO[c as keyof ConsultaEmpresas])
      .map(([c, x]) => [c, String(x)]),
  );
}
