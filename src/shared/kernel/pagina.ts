// Tablas compartidas: tamaño de página fijo y forma de una página servida por la base.
export const POR_PAGINA_TABLA = 10;

// `pagina` es la que se sirvió de verdad (una pedida más allá del final cae en la última).
export type Pagina<T> = { filas: T[]; total: number; pagina: number };

export const paginasDe = (total: number) =>
  Math.max(1, Math.ceil(total / POR_PAGINA_TABLA));

export type ParamsUrl = Record<string, string | string[] | undefined>;

// Primer valor de cada parámetro (de la página o de un GET): lo que luego valida el Zod de cada tabla.
export function valoresUrl(fuente: ParamsUrl | URLSearchParams) {
  if (fuente instanceof URLSearchParams) return Object.fromEntries(fuente);
  return Object.fromEntries(
    Object.entries(fuente).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  );
}

// Solo letras, números, espacio y . _ / - @ : el texto va dentro de un filtro de PostgREST.
export function sanearBusqueda(texto: string | undefined): string | null {
  const t = (texto ?? "")
    .replace(/[^\p{L}\p{N} ._/@-]/gu, "")
    .trim()
    .slice(0, 40);
  return t || null;
}
