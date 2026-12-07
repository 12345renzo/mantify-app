import { z } from "zod";
import { ROLES_EMPRESA } from "../domain/permisos";
import { tieneCodigo } from "../domain/codigos-operaciones";
import { sanearBusqueda, valoresUrl, type ParamsUrl } from "@/shared/kernel/pagina";

const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

const enumOpcional = <T extends readonly [string, ...string[]]>(valores: T) =>
  z
    .union([z.literal(""), z.enum(valores)])
    .transform((v) => (v === "" ? null : v));

export const personaSchema = z
  .object({
    nombres: z.string().trim().min(1, "Escribe los nombres.").max(80),
    apellidos: z.string().trim().min(1, "Escribe los apellidos.").max(80),
    tipoDocumento: enumOpcional(["DNI", "CE", "PASAPORTE"] as const),
    numeroDocumento: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : v.toUpperCase()))
      .refine(
        (v) => v === null || /^[A-Z0-9]{6,15}$/.test(v),
        "Entre 6 y 15 letras o números.",
      ),
    // Un cargo de la empresa, u «OTRO» con el nombre en cargoNuevo (la base lo crea o reutiliza).
    cargoId: z
      .string()
      .refine((v) => v !== "", "Elige un cargo.")
      .refine(
        (v) => v === "OTRO" || z.uuid().safeParse(v).success,
        "Cargo no válido.",
      ),
    cargoNuevo: opcional(80),
    telefono: z
      .string()
      .trim()
      .transform((v) => (v === "" ? null : v))
      .refine(
        (v) => v === null || /^[0-9+ ]{6,20}$/.test(v),
        "Solo números, espacios y +.",
      ),
    tipoVinculo: enumOpcional(["PROPIO", "CONTRATISTA"] as const),
  })
  .refine((p) => (p.tipoDocumento === null) === (p.numeroDocumento === null), {
    message: "Indica tipo y número de documento juntos.",
    path: ["numeroDocumento"],
  })
  .refine((p) => p.cargoId !== "OTRO" || p.cargoNuevo !== null, {
    message: "Escribe el cargo.",
    path: ["cargoNuevo"],
  })
  .transform(({ cargoId, cargoNuevo, ...p }) => ({
    ...p,
    cargoId: cargoId === "OTRO" ? null : cargoId,
    cargoNuevo: cargoId === "OTRO" ? cargoNuevo : null,
  }));
export type PersonaEntrada = z.output<typeof personaSchema>;

export const CAMPOS_PERSONA = [
  "nombres",
  "apellidos",
  "tipoDocumento",
  "numeroDocumento",
  "cargoId",
  "cargoNuevo",
  "telefono",
  "tipoVinculo",
] as const;

// Campos del formulario como texto (lo que falta, vacío): igual en el navegador y en la server action.
export const valoresDe = (fd: FormData, campos: readonly string[]) =>
  Object.fromEntries(campos.map((c) => [c, String(fd.get(c) ?? "")]));

const correo = z
  .email("Correo no válido.")
  .max(160)
  .transform((v) => v.trim().toLowerCase());

export const crearCuentaSchema = z.object({
  empresaId: z.union([z.literal(""), z.uuid()]).transform((v) => v || null),
  rol: z.enum(ROLES_EMPRESA, "Elige un rol."),
  correo,
  // Persona existente sin cuenta, o vacío para crear una nueva con los datos de abajo.
  personaId: z.union([z.literal(""), z.uuid()]).transform((v) => v || null),
});

export const asignarPersonaSchema = z.object({
  cuentaId: z.uuid(),
  correo,
  personaId: z.union([z.literal(""), z.uuid()]).transform((v) => v || null),
});

export const cambiarRolSchema = z.object({
  cuentaId: z.uuid(),
  rol: z.enum(ROLES_EMPRESA, "Elige un rol."),
});

export const darBajaSchema = z.object({ personaId: z.uuid() });

export const cuentaIdSchema = z.object({ cuentaId: z.uuid() });

export const cambiarClaveSchema = z
  .object({
    nueva: z.string().min(12, "Mínimo 12 caracteres.").max(200),
    repetir: z.string(),
  })
  .refine((d) => d.nueva === d.repetir, {
    message: "No coincide con la nueva contraseña.",
    path: ["repetir"],
  });

// Código de formato de la empresa. Solo ASCII (va en el nombre del PDF); el mismo patrón revisa la base.
const codigoOperacion = z
  .string()
  .trim()
  .min(1, "Escribe el código.")
  .max(40, "Máximo 40 caracteres.")
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9 ._-]*$/,
    "Solo letras sin tilde, números, espacios, punto, guion y guion bajo.",
  )
  .refine(tieneCodigo, "Escribe el código real de tu empresa.");

// Un campo por código (CODIGOS_OPERACIONES); el formulario y la action leen los mismos nombres.
export const codigosSchema = z.object({ registroIntervencion: codigoOperacion });

// --- Tablas de Personal (tabla compartida). Las dos van en la misma página, así que cada una lleva su
// prefijo en la URL: c… cuentas, p… personal (?cq=…&ppagina=2). Un valor raro cae en su valor por defecto.
const busqueda = z
  .string()
  .transform((v) => sanearBusqueda(v) ?? "")
  .catch("");
const paginaUrl = z.coerce.number().int().min(1).max(100_000).catch(1);
const direccion = z.enum(["asc", "desc"]).catch("asc");

export const consultaCuentasSchema = z.object({
  q: busqueda,
  estado: z.enum(["todas", "activas", "inactivas"]).catch("todas"),
  rol: z.enum(ROLES_EMPRESA).optional().catch(undefined),
  pagina: paginaUrl,
  orden: z.enum(["rol", "correo", "acceso"]).catch("rol"),
  dir: direccion,
});
export type ConsultaCuentas = z.output<typeof consultaCuentasSchema>;

export const consultaPersonasSchema = z.object({
  q: busqueda,
  estado: z.enum(["todas", "activas", "baja"]).catch("todas"),
  cargo: z.uuid().optional().catch(undefined),
  pagina: paginaUrl,
  orden: z.enum(["estado", "apellidos"]).catch("estado"),
  dir: direccion,
});
export type ConsultaPersonas = z.output<typeof consultaPersonasSchema>;

const POR_DEFECTO_CUENTAS = consultaCuentasSchema.parse({});
const POR_DEFECTO_PERSONAS = consultaPersonasSchema.parse({});

function leerConPrefijo<T>(
  esquema: z.ZodType<T>,
  prefijo: string,
  fuente: ParamsUrl | URLSearchParams,
): T {
  const v = valoresUrl(fuente);
  return esquema.parse(
    Object.fromEntries(
      Object.entries(v)
        .filter(([k]) => k.startsWith(prefijo))
        .map(([k, x]) => [k.slice(prefijo.length), x]),
    ),
  );
}

// Solo lo que no es por defecto, con el prefijo de su tabla.
function aParamsConPrefijo(
  k: Record<string, unknown>,
  defecto: Record<string, unknown>,
  prefijo: string,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(k)
      .filter(([c, x]) => x !== undefined && x !== "" && x !== defecto[c])
      .map(([c, x]) => [prefijo + c, String(x)]),
  );
}

export const leerConsultaCuentas = (f: ParamsUrl | URLSearchParams) =>
  leerConPrefijo(consultaCuentasSchema, "c", f);
export const leerConsultaPersonas = (f: ParamsUrl | URLSearchParams) =>
  leerConPrefijo(consultaPersonasSchema, "p", f);
export const cuentasAParams = (k: ConsultaCuentas) =>
  aParamsConPrefijo(k, POR_DEFECTO_CUENTAS, "c");
export const personasAParams = (k: ConsultaPersonas) =>
  aParamsConPrefijo(k, POR_DEFECTO_PERSONAS, "p");
export const CLAVES_CUENTAS = Object.keys(consultaCuentasSchema.shape).map((k) => `c${k}`);
export const CLAVES_PERSONAS = Object.keys(consultaPersonasSchema.shape).map((k) => `p${k}`);
