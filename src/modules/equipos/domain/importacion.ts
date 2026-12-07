import {
  CODIGO_VALIDO,
  ESTADOS_OPERATIVOS,
  normalizarCodigo,
  type EstadoOperativo,
} from "./equipo";
import { opcionesDe } from "@/modules/catalogos/domain/catalogos";
import { HOROMETRO_MAX, parsearHorometro } from "./horometro";

export const LIMITES_IMPORTACION = {
  bytes: 2 * 1024 * 1024,
  filas: 1000,
  // Categorías y ubicaciones nuevas por archivo (cada una).
  nuevas: 200,
  // Un .xlsx es un zip: se rechaza si lo descomprimido pasa de esto (zip bomb).
  descomprimido: 40 * 1024 * 1024,
  entradasZip: 300,
};

// Un .xlsx real empieza con la firma de zip "PK\x03\x04", sin importar la extensión.
export function pareceXlsx(bytes: Uint8Array): boolean {
  return (
    bytes.length > 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

// Hojas de la plantilla. Se leen por nombre: Equipos (si no está, la primera hoja: archivos viejos),
// Categorías y Ubicaciones (solo sus filas nuevas). Instrucciones no se lee.
export const HOJAS = {
  instrucciones: "Instrucciones",
  categorias: "Categorías",
  ubicaciones: "Ubicaciones",
  equipos: "Equipos",
} as const;

// Lo que pide una categoría o ubicación nueva: lo mismo que su formulario en Catálogos y Cargos.
export const MEDIDORES = opcionesDe("categorias_equipo", "tipo_medidor");
export const TIPOS_UBICACION = opcionesDe("ubicaciones", "tipo");

// Encabezados de la plantilla: los mismos nombres que reconoce leerEncabezados.
export const COLUMNAS_PLANTILLA: [string, string][] = [
  [
    "CODIGO",
    "Obligatoria. Código único del equipo. Si ya existe, el equipo se actualiza.",
  ],
  [
    "CATEGORIA",
    "Obligatoria. Elígela de la lista (hoja «Categorías»; ahí puedes agregar nuevas al final).",
  ],
  [
    "UBICACION",
    "Opcional. Elígela de la lista (hoja «Ubicaciones»; ahí puedes agregar nuevas al final).",
  ],
  ["MARCA", "Opcional."],
  ["MODELO", "Opcional."],
  ["SERIE", "Opcional. Número de serie."],
  [
    "HOROMETRO",
    "Opcional. Número con punto decimal (ej. 1500.5); no puede ser menor que el actual.",
  ],
  [
    "ESTADO",
    `Opcional. ${Object.values(ESTADOS_OPERATIVOS).join(", ")}. Si se deja vacío: Operativo.`,
  ],
  ["ID_EXTERNO", "Opcional. Código del equipo en otro sistema."],
];

type Campo =
  | "codigo"
  | "categoria"
  | "ubicacion"
  | "marca"
  | "modelo"
  | "serie"
  | "horometro"
  | "idExterno"
  | "estado";

// Encabezado sin tildes, mayúsculas ni símbolos → campo.
const ALIAS: Record<string, Campo> = {
  codigo: "codigo",
  codigoequipo: "codigo",
  equipo: "codigo",
  categoria: "categoria",
  flota: "categoria",
  tipo: "categoria",
  tipoequipo: "categoria",
  ubicacion: "ubicacion",
  frente: "ubicacion",
  lugar: "ubicacion",
  marca: "marca",
  modelo: "modelo",
  serie: "serie",
  numeroserie: "serie",
  nserie: "serie",
  nroserie: "serie",
  horometro: "horometro",
  horas: "horometro",
  kilometraje: "horometro",
  km: "horometro",
  idexterno: "idExterno",
  codigoexterno: "idExterno",
  estado: "estado",
  estadooperativo: "estado",
};

const sinTildes = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "");

// Para comparar nombres de catálogo: "Camión  minero" = "camion minero".
export const claveNombre = (t: string) =>
  sinTildes(t).toLowerCase().replace(/\s+/g, " ").trim();

const claveEncabezado = (t: string) =>
  sinTildes(t)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

// Texto de una celda: sin caracteres de control ni espacios de más. Lo que empieza con
// = + - @ se neutraliza quitando esos signos, para que nunca vuelva a ser una fórmula al exportar.
export function limpiarCelda(v: unknown): string {
  if (v === null || v === undefined) return "";
  const t =
    v instanceof Date ? v.toISOString().slice(0, 10) : String(v as string);
  return t
    .replace(/\p{Cc}/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[=+\-@\s]+/, "")
    .slice(0, 200);
}

const ESTADOS: Record<string, EstadoOperativo> = {
  operativo: "OPERATIVO",
  inoperativo: "INOPERATIVO",
  "en mantenimiento": "EN_MANTENIMIENTO",
  mantenimiento: "EN_MANTENIMIENTO",
};

export type Columnas = Partial<Record<Campo, number>>;

export function leerEncabezados(
  fila: unknown[],
): { ok: true; columnas: Columnas } | { ok: false; error: string } {
  const columnas: Columnas = {};
  fila.forEach((celda, i) => {
    const campo = ALIAS[claveEncabezado(limpiarCelda(celda))];
    if (campo && columnas[campo] === undefined) columnas[campo] = i;
  });
  const faltan = (["codigo", "categoria"] as const).filter(
    (c) => columnas[c] === undefined,
  );
  return faltan.length
    ? {
        ok: false,
        error: `Faltan columnas obligatorias en la primera fila: ${faltan
          .map((c) => c.toUpperCase())
          .join(", ")}.`,
      }
    : { ok: true, columnas };
}

// Lo ya guardado en la empresa: claveNombre(nombre, o nombre de flota en categorías) → id y si está activa.
export type Guardado = { id: string; activo: boolean };
export type Catalogos = {
  categorias: Map<string, Guardado>;
  ubicaciones: Map<string, Guardado>;
};

// Categoría o ubicación de un equipo: la guardada (id) o una nueva de este archivo (nombre).
export type RefCatalogo = { id: string } | { nombre: string };

export type NuevaCategoria = {
  nombre: string;
  tipoMedidor: keyof typeof MEDIDORES;
};
export type NuevaUbicacion = {
  nombre: string;
  tipo: keyof typeof TIPOS_UBICACION;
};

export type FilaImportada = {
  codigo: string;
  categoria: RefCatalogo;
  ubicacion: RefCatalogo | null;
  marca: string | null;
  modelo: string | null;
  numeroSerie: string | null;
  idExterno: string | null;
  estadoOperativo: EstadoOperativo | null;
  horometro: number | null;
};

// `hoja` y `fila` como las ve el usuario en Excel (la fila 1 es el encabezado).
export type ErrorFila = { hoja: string; fila: number; motivo: string };

const MAX_NOMBRE = 80;

// Nombre nuevo de categoría o ubicación: «Primera mayúscula, el resto minúscula», sin espacios de más.
export function formatoNombre(t: string): string {
  const limpio = limpiarCelda(t);
  return (
    limpio.charAt(0).toLocaleUpperCase("es") +
    limpio.slice(1).toLocaleLowerCase("es")
  );
}

// Valor de una lista (Horas, Kilómetros, Sede…): por su texto o por su código, sin tildes ni mayúsculas.
function opcionDe<K extends string>(
  opciones: Record<K, string>,
  texto: string,
): K | undefined {
  const t = claveNombre(texto);
  return (Object.keys(opciones) as K[]).find(
    (k) => claveNombre(k) === t || claveNombre(opciones[k]) === t,
  );
}

// Filas nuevas de la hoja Categorías o Ubicaciones (columna A nombre, B la opción). Las guardadas (y las
// repetidas en la hoja) se saltan: mismo nombre sin importar mayúsculas ni tildes = la misma.
function leerNuevas<K extends string>(
  filas: unknown[][],
  hoja: string,
  guardadas: Map<string, Guardado>,
  opciones: Record<K, string>,
  etiqueta: string,
): { nuevas: { nombre: string; opcion: K }[]; errores: ErrorFila[] } {
  const nuevas: { nombre: string; opcion: K }[] = [];
  const errores: ErrorFila[] = [];
  const vistas = new Set<string>();
  filas.slice(1).forEach((celdas, i) => {
    const fila = i + 2;
    const nombre = formatoNombre(String(celdas[0] ?? ""));
    const clave = claveNombre(nombre);
    if (!clave || guardadas.has(clave) || vistas.has(clave)) return;
    vistas.add(clave);
    if (nombre.length > MAX_NOMBRE) {
      return errores.push({
        hoja,
        fila,
        motivo: `Nombre de más de ${MAX_NOMBRE} caracteres.`,
      });
    }
    const opcion = opcionDe(opciones, limpiarCelda(celdas[1]));
    if (!opcion) {
      return errores.push({
        hoja,
        fila,
        motivo: `«${nombre}»: elige ${etiqueta} (${Object.values<string>(opciones).join(", ")}).`,
      });
    }
    nuevas.push({ nombre, opcion });
  });
  return { nuevas, errores };
}

// Una categoría o ubicación de un equipo: guardada y activa → su id; nueva del archivo → su nombre.
function referencia(
  texto: string,
  guardadas: Map<string, Guardado>,
  nuevas: Map<string, string>,
  que: { articulo: string; hoja: string },
): { ok: true; ref: RefCatalogo } | { ok: false; error: string } {
  const clave = claveNombre(texto);
  const guardada = guardadas.get(clave);
  if (guardada?.activo) return { ok: true, ref: { id: guardada.id } };
  if (guardada) {
    return {
      ok: false,
      error: `${que.articulo} «${texto}» está desactivada: actívala en Catálogos y Cargos.`,
    };
  }
  const nueva = nuevas.get(clave);
  if (nueva) return { ok: true, ref: { nombre: nueva } };
  return {
    ok: false,
    error: `${que.articulo} «${texto}» no existe: elígela de la lista o agrégala en la hoja «${que.hoja}».`,
  };
}

// Horómetro: número de Excel tal cual (con rango) o texto estricto. "-5", "1e5" o "=1+1" no pasan.
function leerHorometro(v: unknown): number | null | undefined {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") {
    return Number.isFinite(v) && v >= 0 && v <= HOROMETRO_MAX
      ? Math.round(v * 100) / 100
      : undefined;
  }
  return parsearHorometro(String(v)) ?? undefined;
}

type Disponibles = {
  guardados: Catalogos;
  // claveNombre → nombre con formato, de las nuevas de este archivo.
  categorias: Map<string, string>;
  ubicaciones: Map<string, string>;
};

// null = fila vacía (se salta). Si no, el equipo o el error de esa fila.
function parsearFilaEquipo(
  celdas: unknown[],
  columnas: Columnas,
  d: Disponibles,
): { ok: true; equipo: FilaImportada } | { ok: false; error: string } | null {
  const celda = (c: Campo) =>
    columnas[c] === undefined ? "" : limpiarCelda(celdas[columnas[c]]);
  const crudo = (c: Campo) =>
    columnas[c] === undefined ? null : celdas[columnas[c]];
  if (celdas.every((c) => limpiarCelda(c) === "")) return null;

  const codigo = normalizarCodigo(celda("codigo"));
  if (!codigo) return { ok: false, error: "Falta el código." };
  if (!CODIGO_VALIDO.test(codigo)) {
    return {
      ok: false,
      error: `Código «${codigo.slice(0, 30)}» no válido: hasta 30 letras, números o . _ / -.`,
    };
  }
  const nombreCat = celda("categoria");
  if (!nombreCat) return { ok: false, error: "Falta la categoría." };
  const categoria = referencia(
    nombreCat,
    d.guardados.categorias,
    d.categorias,
    {
      articulo: "La categoría",
      hoja: HOJAS.categorias,
    },
  );
  if (!categoria.ok) return categoria;

  const nombreUbi = celda("ubicacion");
  const ubicacion = nombreUbi
    ? referencia(nombreUbi, d.guardados.ubicaciones, d.ubicaciones, {
        articulo: "La ubicación",
        hoja: HOJAS.ubicaciones,
      })
    : null;
  if (ubicacion && !ubicacion.ok) return ubicacion;

  const textoEstado = celda("estado");
  const estadoOperativo = textoEstado
    ? ESTADOS[claveNombre(textoEstado)]
    : null;
  if (estadoOperativo === undefined) {
    return {
      ok: false,
      error: `Estado «${textoEstado}» no válido: usa Operativo, Inoperativo o En mantenimiento.`,
    };
  }
  const horometro = leerHorometro(crudo("horometro"));
  if (horometro === undefined) {
    return {
      ok: false,
      error: "Horómetro no válido: un número entre 0 y 1,000,000.",
    };
  }
  const opcional = (c: Campo) => celda(c).slice(0, 80) || null;
  return {
    ok: true,
    equipo: {
      codigo,
      categoria: categoria.ref,
      ubicacion: ubicacion?.ref ?? null,
      marca: opcional("marca"),
      modelo: opcional("modelo"),
      numeroSerie: opcional("serie"),
      idExterno: opcional("idExterno"),
      estadoOperativo,
      horometro,
    },
  };
}

// Hojas del archivo por nombre (sin tildes ni mayúsculas). Sin hoja «Equipos»: la primera (archivos viejos).
export type HojaLeida = { nombre: string; filas: unknown[][] };
function hojaDe(hojas: HojaLeida[], nombre: string): unknown[][] | undefined {
  return hojas.find((h) => claveNombre(h.nombre) === claveNombre(nombre))
    ?.filas;
}

export type Importacion = {
  categorias: NuevaCategoria[];
  ubicaciones: NuevaUbicacion[];
  validas: { fila: number; equipo: FilaImportada }[];
  errores: ErrorFila[];
};

// Arma lo que se guarda: categorías y ubicaciones nuevas, y los equipos que las usan (o usan las guardadas).
// Un error de fila no corta las demás; un archivo sin forma (sin filas, columnas o pasado de límites) sí.
export function prepararImportacion(
  hojas: HojaLeida[],
  guardados: Catalogos,
): { ok: false; error: string } | ({ ok: true } & Importacion) {
  const filas = hojaDe(hojas, HOJAS.equipos) ?? hojas[0]?.filas ?? [];
  if (filas.length < 2) {
    return { ok: false, error: "El archivo no tiene filas de equipos." };
  }
  if (filas.length - 1 > LIMITES_IMPORTACION.filas) {
    return {
      ok: false,
      error: `Máximo ${LIMITES_IMPORTACION.filas} equipos por archivo. Divídelo en varios.`,
    };
  }
  const enc = leerEncabezados(filas[0]);
  if (!enc.ok) return enc;

  const cats = leerNuevas(
    hojaDe(hojas, HOJAS.categorias) ?? [],
    HOJAS.categorias,
    guardados.categorias,
    MEDIDORES,
    "en qué se mide",
  );
  const ubis = leerNuevas(
    hojaDe(hojas, HOJAS.ubicaciones) ?? [],
    HOJAS.ubicaciones,
    guardados.ubicaciones,
    TIPOS_UBICACION,
    "el tipo",
  );
  if (
    Math.max(cats.nuevas.length, ubis.nuevas.length) >
    LIMITES_IMPORTACION.nuevas
  ) {
    return {
      ok: false,
      error: `Máximo ${LIMITES_IMPORTACION.nuevas} categorías y ${LIMITES_IMPORTACION.nuevas} ubicaciones nuevas por archivo.`,
    };
  }
  const porClave = (l: { nombre: string }[]) =>
    new Map(l.map((x) => [claveNombre(x.nombre), x.nombre]));
  const disponibles: Disponibles = {
    guardados,
    categorias: porClave(cats.nuevas),
    ubicaciones: porClave(ubis.nuevas),
  };

  const validas: { fila: number; equipo: FilaImportada }[] = [];
  const errores: ErrorFila[] = [...cats.errores, ...ubis.errores];
  const vistos = new Map<string, number>();
  const hoja = HOJAS.equipos;
  filas.slice(1).forEach((celdas, i) => {
    const fila = i + 2;
    const r = parsearFilaEquipo(celdas, enc.columnas, disponibles);
    if (r === null) return;
    if (!r.ok) return errores.push({ hoja, fila, motivo: r.error });
    const anterior = vistos.get(r.equipo.codigo);
    if (anterior !== undefined) {
      return errores.push({
        hoja,
        fila,
        motivo: `Código ${r.equipo.codigo} repetido (ya está en la fila ${anterior}).`,
      });
    }
    vistos.set(r.equipo.codigo, fila);
    validas.push({ fila, equipo: r.equipo });
  });
  return {
    ok: true,
    categorias: cats.nuevas.map((c) => ({
      nombre: c.nombre,
      tipoMedidor: c.opcion,
    })),
    ubicaciones: ubis.nuevas.map((u) => ({ nombre: u.nombre, tipo: u.opcion })),
    validas,
    errores,
  };
}
