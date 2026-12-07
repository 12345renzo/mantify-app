import { puede } from "./permisos";

// Valor de un código que la empresa aún no cargó. Se imprime tal cual, pero bloquea la operación.
// Es el mismo literal que el default de la columna y que revisan la base y el trigger.
export const CODIGO_SIN_CONFIGURAR = "EMPRESA SIN CODIGO";

// Códigos de formato de la empresa (columnas de `empresas`). Uno por operación: para agregar otro
// (backlog, orden de parada…), su columna en la base y una fila aquí.
export const CODIGOS_OPERACIONES = [
  {
    campo: "registroIntervencion",
    etiqueta: "Registro de intervenciones (F-40)",
    ejemplo: "SGIF-FOR-MTTO-40",
  },
] as const;

export type CampoCodigo = (typeof CODIGOS_OPERACIONES)[number]["campo"];
export const CAMPOS_CODIGOS: CampoCodigo[] = CODIGOS_OPERACIONES.map((c) => c.campo);
export type CodigosOperaciones = Record<CampoCodigo, string>;

export const tieneCodigo = (codigo: string) =>
  codigo.trim().toUpperCase() !== CODIGO_SIN_CONFIGURAR;

export type Pendiente = "clave" | "firma" | "codigos";

// Lo que el usuario debe completar; el aviso sigue hasta que lo haga. La firma la piden quienes firman
// cierres y validaciones (los que ven «Mi firma»); los códigos, solo el planificador.
export function pendientesDe(
  rol: string | null,
  hechos: { debeCambiarClave: boolean; sinFirma: boolean; sinCodigos: boolean },
): Pendiente[] {
  const p: Pendiente[] = [];
  if (hechos.debeCambiarClave) p.push("clave");
  if (hechos.sinFirma && puede(rol, "crear", "trabajos")) p.push("firma");
  if (hechos.sinCodigos && rol === "PLANIFICADOR") p.push("codigos");
  return p;
}
