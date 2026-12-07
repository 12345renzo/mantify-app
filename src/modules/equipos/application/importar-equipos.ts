import type {
  CatalogosRepositorio,
  Elemento as ElementoCatalogo,
} from "@/modules/catalogos/application/repositorios";
import {
  empresaDeTrabajo,
  exigirPermiso,
} from "@/modules/identidad/application/acceso";
import type { Actor } from "@/shared/kernel/actor";
import { DomainError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import {
  columna,
  crearXlsx,
  listaDeHoja,
  listaFija,
} from "@/shared/exportar/xlsx";
import { ESTADOS_OPERATIVOS } from "../domain/equipo";
import {
  claveNombre,
  COLUMNAS_PLANTILLA,
  HOJAS,
  LIMITES_IMPORTACION,
  MEDIDORES,
  pareceXlsx,
  prepararImportacion,
  TIPOS_UBICACION,
  type ErrorFila,
  type Guardado,
} from "../domain/importacion";
import type { EquiposRepositorio, LectorExcel } from "./repositorios";

export type ResumenImportacion = {
  creados: number;
  actualizados: number;
  categoriasCreadas: string[];
  ubicacionesCreadas: string[];
  errores: ErrorFila[];
};

const MOTIVO_BASE = {
  HOROMETRO_MENOR:
    "El horómetro es menor que el actual del equipo. Corrígelo a mano si está mal.",
  DUPLICADO: "Otro equipo ya usa ese código.",
  CATALOGO: "La categoría o la ubicación ya no es válida.",
  DATOS: "Algún dato no es válido para guardar.",
} as const;

// Lo guardado en la empresa (activas e inactivas), por nombre y, en categorías, también por nombre de flota.
function guardados(
  lista: ElementoCatalogo[],
  campos: string[],
): Map<string, Guardado> {
  const m = new Map<string, Guardado>();
  for (const x of lista) {
    for (const c of campos) {
      const n = x.valores[c];
      if (typeof n === "string" && n)
        m.set(claveNombre(n), { id: x.id, activo: x.activo });
    }
  }
  return m;
}

const ORDEN_HOJA: string[] = [
  HOJAS.categorias,
  HOJAS.ubicaciones,
  HOJAS.equipos,
];

// Guarda las categorías y ubicaciones nuevas del archivo, crea los equipos nuevos y actualiza los existentes
// por código. Las filas con error se reportan sin cortar la importación. Un archivo inválido (tamaño, formato,
// columnas, límites) se rechaza entero.
export async function importarEquipos(
  actor: Actor | null,
  bytes: Uint8Array,
  repos: {
    equipos: EquiposRepositorio;
    catalogos: CatalogosRepositorio;
    excel: LectorExcel;
  },
): Promise<Result<ResumenImportacion>> {
  const permiso = exigirPermiso(actor, "crear", "flota");
  if (!permiso.ok) return permiso;
  const empresa = empresaDeTrabajo(permiso.value, null);
  if (!empresa.ok) return empresa;

  if (bytes.length > LIMITES_IMPORTACION.bytes) {
    return err(new DomainError("VALIDATION", "ARCHIVO_GRANDE"));
  }
  if (!pareceXlsx(bytes)) {
    return err(new DomainError("VALIDATION", "NO_XLSX"));
  }
  const [hojas, cats, ubis] = await Promise.all([
    repos.excel.leerHojas(bytes),
    repos.catalogos.listar("categorias_equipo", empresa.value),
    repos.catalogos.listar("ubicaciones", empresa.value),
  ]);
  if (!hojas.ok) return hojas;

  const prep = prepararImportacion(hojas.value, {
    categorias: guardados(cats, ["nombre", "nombre_flota"]),
    ubicaciones: guardados(ubis, ["nombre"]),
  });
  if (!prep.ok) return err(new DomainError("VALIDATION", prep.error));

  const resumen: ResumenImportacion = {
    creados: 0,
    actualizados: 0,
    categoriasCreadas: [],
    ubicacionesCreadas: [],
    errores: [...prep.errores],
  };
  if (
    prep.validas.length + prep.categorias.length + prep.ubicaciones.length >
    0
  ) {
    const r = await repos.equipos.importar(prep);
    if (!r.ok) return r;
    resumen.categoriasCreadas = r.value.categoriasCreadas;
    resumen.ubicacionesCreadas = r.value.ubicacionesCreadas;
    for (const x of r.value.filas) {
      if ("error" in x) {
        resumen.errores.push({
          hoja: HOJAS.equipos,
          fila: x.fila,
          motivo: MOTIVO_BASE[x.error],
        });
      } else if (x.accion === "CREADO") resumen.creados++;
      else resumen.actualizados++;
    }
  }
  resumen.errores.sort(
    (a, b) =>
      ORDEN_HOJA.indexOf(a.hoja) - ORDEN_HOJA.indexOf(b.hoja) ||
      a.fila - b.fila,
  );
  return ok(resumen);
}

type Archivo = { nombre: string; tipo: string; bytes: Uint8Array };

// Rango de filas de una columna, desde la 2 (bajo el encabezado).
const rango = (col: number, hasta: number) =>
  `${columna(col)}2:${columna(col)}${hasta}`;
const fijo = (col: number, hasta: number) =>
  `$${columna(col)}$2:$${columna(col)}$${hasta}`;

// Formato para llenar e importar: Instrucciones; Categorías y Ubicaciones con las guardadas (bloqueadas) y
// filas libres debajo para agregar nuevas; y Equipos, con listas desplegables tomadas de esas hojas.
export async function plantillaImportacion(
  actor: Actor | null,
  repos: { catalogos: CatalogosRepositorio },
): Promise<Result<Archivo>> {
  const permiso = exigirPermiso(actor, "crear", "flota");
  if (!permiso.ok) return permiso;
  const empresa = empresaDeTrabajo(permiso.value, null);
  if (!empresa.ok) return empresa;

  const [cats, ubis] = await Promise.all([
    repos.catalogos.listar("categorias_equipo", empresa.value),
    repos.catalogos.listar("ubicaciones", empresa.value),
  ]);
  // Solo las activas: [nombre, texto de su opción], por nombre.
  const filasDe = (
    lista: ElementoCatalogo[],
    campo: string,
    opciones: Record<string, string>,
  ) =>
    lista
      .filter((x) => x.activo)
      .map((x) => [
        String(x.valores.nombre),
        opciones[String(x.valores[campo])] ?? "",
      ])
      .sort((a, b) => a[0].localeCompare(b[0], "es"));
  const categorias = filasDe(cats, "tipo_medidor", MEDIDORES);
  const ubicaciones = filasDe(ubis, "tipo", TIPOS_UBICACION);

  // Última fila que puede tener datos: las guardadas + las nuevas permitidas (+ encabezado).
  const finCat = categorias.length + LIMITES_IMPORTACION.nuevas + 1;
  const finUbi = ubicaciones.length + LIMITES_IMPORTACION.nuevas + 1;
  const finEq = LIMITES_IMPORTACION.filas + 1;
  const col = (nombre: string) =>
    COLUMNAS_PLANTILLA.findIndex(([c]) => c === nombre);
  const nuevas = (n: number) => `${n + 2}`;

  return ok({
    nombre: "plantilla-equipos.xlsx",
    tipo: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    bytes: crearXlsx([
      {
        nombre: HOJAS.instrucciones,
        anchos: [16, 90],
        filas: [
          ["Paso", "Qué hacer"],
          [
            "1. Categorías",
            `Las guardadas están bloqueadas. Para agregar una nueva, escríbela desde la fila ${nuevas(categorias.length)}: nombre y en qué se mide (${Object.values(MEDIDORES).join(" o ")}).`,
          ],
          [
            "2. Ubicaciones",
            `Igual: desde la fila ${nuevas(ubicaciones.length)}, nombre y tipo (${Object.values(TIPOS_UBICACION).join(", ")}).`,
          ],
          [
            "3. Equipos",
            "Una fila por equipo, sin cambiar la primera fila. La categoría, la ubicación y el estado se eligen de la lista.",
          ],
          ["4. Subir", "En Equipos → Importar Excel."],
          [
            "Nombres",
            "Si una categoría o ubicación ya existe (aunque cambien mayúsculas o tildes), se usa la guardada. Las nuevas se guardan con la primera letra en mayúscula.",
          ],
          [
            "Límite",
            `Hasta ${LIMITES_IMPORTACION.filas} equipos, ${LIMITES_IMPORTACION.nuevas} categorías y ${LIMITES_IMPORTACION.nuevas} ubicaciones nuevas, y 2 MB por archivo.`,
          ],
          [],
          ["Columna", "Qué poner en la hoja «Equipos»"],
          ...COLUMNAS_PLANTILLA,
        ],
      },
      {
        nombre: HOJAS.categorias,
        filas: [["NOMBRE", "SE MIDE EN"], ...categorias],
        bloqueo: { columnasLibres: 2 },
        listas: [
          {
            celdas: rango(1, finCat),
            formula: listaFija(Object.values(MEDIDORES)),
            mensaje: `Elige ${Object.values(MEDIDORES).join(" o ")}.`,
          },
        ],
      },
      {
        nombre: HOJAS.ubicaciones,
        filas: [["NOMBRE", "TIPO"], ...ubicaciones],
        bloqueo: { columnasLibres: 2 },
        listas: [
          {
            celdas: rango(1, finUbi),
            formula: listaFija(Object.values(TIPOS_UBICACION)),
            mensaje: `Elige ${Object.values(TIPOS_UBICACION).join(", ")}.`,
          },
        ],
      },
      {
        nombre: HOJAS.equipos,
        filas: [COLUMNAS_PLANTILLA.map(([c]) => c)],
        listas: [
          {
            celdas: rango(col("CATEGORIA"), finEq),
            formula: listaDeHoja(HOJAS.categorias, fijo(0, finCat)),
            mensaje:
              "Elige una categoría de la lista o agrégala en la hoja «Categorías».",
          },
          {
            celdas: rango(col("UBICACION"), finEq),
            formula: listaDeHoja(HOJAS.ubicaciones, fijo(0, finUbi)),
            mensaje:
              "Elige una ubicación de la lista o agrégala en la hoja «Ubicaciones».",
          },
          {
            celdas: rango(col("ESTADO"), finEq),
            formula: listaFija(Object.values(ESTADOS_OPERATIVOS)),
            mensaje: `Elige ${Object.values(ESTADOS_OPERATIVOS).join(", ")}.`,
          },
        ],
      },
    ]),
  });
}
