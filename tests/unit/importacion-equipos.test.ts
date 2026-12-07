import { strToU8, zipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import type { CatalogosRepositorio } from "@/modules/catalogos/application/repositorios";
import {
  importarEquipos,
  plantillaImportacion,
} from "@/modules/equipos/application/importar-equipos";
import type { EquiposRepositorio } from "@/modules/equipos/application/repositorios";
import {
  formatoNombre,
  limpiarCelda,
  pareceXlsx,
  prepararImportacion as preparar,
  type Catalogos,
  type HojaLeida,
} from "@/modules/equipos/domain/importacion";
import type { Actor } from "@/shared/kernel/actor";
import { ok } from "@/shared/kernel/result";

vi.mock("server-only", () => ({}));
const { lectorExcel } =
  await import("@/modules/equipos/infrastructure/excel-lector");

const CAT = "0190a1b2-0000-7000-8000-0000000000c1";
const UBI = "0190a1b2-0000-7000-8000-0000000000d1";
const activa = (id: string) => ({ id, activo: true });
const catalogos: Catalogos = {
  categorias: new Map([
    ["camion minero", activa(CAT)],
    ["volquete", activa(CAT)],
    ["grua", { id: "vieja", activo: false }],
  ]),
  ubicaciones: new Map([["lomadas 4", activa(UBI)]]),
};
// Archivo de una sola hoja «Equipos» (como las plantillas viejas), o con más hojas.
const prepararImportacion = (
  filas: unknown[][],
  cats: Catalogos,
  otras: HojaLeida[] = [],
) => preparar([{ nombre: "Equipos", filas }, ...otras], cats);
const ENC = [
  "Código",
  "Categoría",
  "Ubicación",
  "Marca",
  "Horómetro",
  "Estado",
];

describe("limpiarCelda", () => {
  it("neutraliza fórmulas y quita caracteres de control", () => {
    expect(limpiarCelda('=HYPERLINK("http://x","clic")')).toBe(
      'HYPERLINK("http://x","clic")',
    );
    expect(limpiarCelda("+cmd|' /C calc'!A0")).toBe("cmd|' /C calc'!A0");
    expect(limpiarCelda("@SUM(A1)")).toBe("SUM(A1)");
    expect(limpiarCelda("a\u0000b\tc\n d")).toBe("a b c d");
    expect(limpiarCelda(null)).toBe("");
    expect(limpiarCelda(1500)).toBe("1500");
    expect(limpiarCelda("x".repeat(5000))).toHaveLength(200);
  });
});

describe("prepararImportacion", () => {
  it("crea las válidas y reporta cada fila con error, con su número de Excel", () => {
    const r = prepararImportacion(
      [
        ENC,
        ["eq 01", "Camión Minero", "Lomadas 4", "CAT", 1500, "Operativo"],
        [],
        ["EQ-02", "VOLQUETE", "", "", "", ""],
        ["EQ01", "Volquete", "", "", "", ""],
        ["EQ-03", "Excavadora", "", "", "", ""],
        ["EQ-04", "Volquete", "", "", "mil", ""],
        ["EQ-05", "Volquete", "", "", -5, ""],
        ["EQ-06", "Volquete", "Marte", "", "", ""],
        ["EQ-07", "Volquete", "", "", "", "Roto"],
        ["EQ#08", "Volquete", "", "", "", ""],
        ["", "Volquete", "", "", "", ""],
        ["EQ-09", "Volquete", "", "<script>alert(1)</script>", "1e6", ""],
      ],
      catalogos,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.validas.map((v) => [v.fila, v.equipo.codigo])).toEqual([
      [2, "EQ01"],
      [4, "EQ-02"],
    ]);
    expect(r.validas[0].equipo).toMatchObject({
      categoria: { id: CAT },
      ubicacion: { id: UBI },
      marca: "CAT",
      horometro: 1500,
      estadoOperativo: "OPERATIVO",
    });
    expect(r.errores.map((e) => e.fila)).toEqual([
      5, 6, 7, 8, 9, 10, 11, 12, 13,
    ]);
    expect(r.errores[0].motivo).toContain("repetido (ya está en la fila 2)");
    expect(r.errores[1].motivo).toContain("«Excavadora» no existe");
  });

  it("columnas faltantes, archivo vacío y demasiadas filas rechazan el archivo entero", () => {
    const sinCat = prepararImportacion(
      [
        ["Código", "Marca"],
        ["E1", "x"],
      ],
      catalogos,
    );
    expect(!sinCat.ok && sinCat.error).toContain("CATEGORIA");
    expect(prepararImportacion([ENC], catalogos).ok).toBe(false);
    const muchas = Array.from({ length: 1001 }, (_, i) => [
      `E${i}`,
      "Volquete",
    ]);
    expect(prepararImportacion([ENC, ...muchas], catalogos).ok).toBe(false);
  });

  it("acepta encabezados con otra forma (FLOTA, N° serie)", () => {
    const r = prepararImportacion(
      [
        ["codigo ", "FLOTA", "N° Serie"],
        ["A1", "volquete", "S-9"],
      ],
      catalogos,
    );
    expect(r.ok && r.validas[0].equipo).toMatchObject({
      categoria: { id: CAT },
      numeroSerie: "S-9",
    });
  });

  it("una categoría guardada pero desactivada es error de la fila (no se reactiva sola)", () => {
    const r = prepararImportacion([ENC, ["E1", "Grúa"]], catalogos);
    expect(r.ok && r.errores[0].motivo).toContain("está desactivada");
  });

  it("guarda las nuevas de las hojas Categorías y Ubicaciones y los equipos las usan por nombre", () => {
    const r = prepararImportacion(
      [ENC, ["E1", "grua TORRE", "tajo norte"], ["E2", "Volquete", "Marte"]],
      catalogos,
      [
        {
          nombre: "Categorías",
          filas: [
            ["NOMBRE", "SE MIDE EN"],
            ["Volquete", "Horas"], // guardada: se salta
            ["  GRÚA   torre ", "kilometros"],
            ["Grua Torre", "Horas"], // repetida en la hoja: se salta
            ["Sin medida", ""],
            ["Grua", "Horas"], // guardada (inactiva): no se vuelve a crear
          ],
        },
        {
          nombre: "Ubicaciones",
          filas: [
            ["NOMBRE", "TIPO"],
            ["Tajo norte", "Frente"],
            ["X".repeat(81), "Sede"],
          ],
        },
      ],
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.categorias).toEqual([
      { nombre: "Grúa torre", tipoMedidor: "KILOMETROS" },
    ]);
    expect(r.ubicaciones).toEqual([{ nombre: "Tajo norte", tipo: "FRENTE" }]);
    expect(r.validas[0].equipo).toMatchObject({
      categoria: { nombre: "Grúa torre" },
      ubicacion: { nombre: "Tajo norte" },
    });
    expect(r.errores.map((e) => [e.hoja, e.fila])).toEqual([
      ["Categorías", 5],
      ["Ubicaciones", 3],
      ["Equipos", 3],
    ]);
    expect(r.errores[0].motivo).toContain("Horas, Kilómetros");
    expect(r.errores[2].motivo).toContain("hoja «Ubicaciones»");
  });

  it("más de 200 categorías nuevas rechaza el archivo", () => {
    const muchas = Array.from({ length: 201 }, (_, i) => [`Cat ${i}`, "Horas"]);
    const r = prepararImportacion([ENC, ["E1", "Volquete"]], catalogos, [
      { nombre: "Categorías", filas: [["NOMBRE", "SE MIDE EN"], ...muchas] },
    ]);
    expect(!r.ok && r.error).toContain("200 categorías");
  });
});

describe("formatoNombre", () => {
  it("primera letra en mayúscula, el resto en minúscula y sin espacios de más", () => {
    expect(formatoNombre("  ÉXCAVADORA   cat ")).toBe("Éxcavadora cat");
    expect(formatoNombre("mina TOQUEPALA")).toBe("Mina toquepala");
    expect(formatoNombre("")).toBe("");
  });
});

// Un .xlsx mínimo de verdad (zip con sus XML), para probar el lector sin archivos externos.
function xlsx(
  filas: (string | number)[][],
  extra: Record<string, Uint8Array> = {},
) {
  const strings: string[] = [];
  const celda = (v: string | number, ref: string) => {
    if (typeof v === "number") return `<c r="${ref}"><v>${v}</v></c>`;
    strings.push(v);
    return `<c r="${ref}" t="s"><v>${strings.length - 1}</v></c>`;
  };
  const filasXml = filas
    .map(
      (f, i) =>
        `<row r="${i + 1}">${f.map((v, j) => celda(v, `${String.fromCharCode(65 + j)}${i + 1}`)).join("")}</row>`,
    )
    .join("");
  const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return zipSync({
    "[Content_Types].xml": strToU8(
      '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>',
    ),
    "_rels/.rels": strToU8(
      '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    ),
    "xl/workbook.xml": strToU8(
      '<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Hoja1" sheetId="1" r:id="rId1"/></sheets></workbook>',
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>',
    ),
    "xl/worksheets/sheet1.xml": strToU8(
      `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${filasXml}</sheetData></worksheet>`,
    ),
    "xl/sharedStrings.xml": strToU8(
      `<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${strings.map((s) => `<si><t>${esc(s)}</t></si>`).join("")}</sst>`,
    ),
    ...extra,
  });
}

describe("lector de Excel", () => {
  it("lee un .xlsx real", async () => {
    const bytes = xlsx([ENC, ["EQ-01", "Volquete", "", "CAT", 1500, ""]]);
    expect(pareceXlsx(bytes)).toBe(true);
    const r = await lectorExcel.leer(bytes);
    expect(r.ok && r.value[1]).toEqual([
      "EQ-01",
      "Volquete",
      null,
      "CAT",
      1500,
      null,
    ]);
  });

  it("rechaza un zip bomb y un archivo que no es xlsx", async () => {
    // 60 MB de ceros comprimen a unos pocos KB: el índice del zip los delata sin descomprimir.
    const bomba = xlsx([ENC], {
      "xl/media/relleno.bin": new Uint8Array(60 * 1024 * 1024),
    });
    expect(bomba.length).toBeLessThan(2 * 1024 * 1024);
    const r = await lectorExcel.leer(bomba);
    expect(!r.ok && r.error.message).toBe("ZIP_SOSPECHOSO");
    expect(pareceXlsx(strToU8("codigo,categoria\nEQ1,Volquete"))).toBe(false);
    const roto = await lectorExcel.leer(strToU8("PK\u0003\u0004basura"));
    expect(roto.ok).toBe(false);
  });
});

describe("importarEquipos", () => {
  const planificador: Actor = {
    id: "u1",
    email: "p@a.pe",
    rol: "PLANIFICADOR",
    empresaId: "0190a1b2-0000-7000-8000-00000000000a",
    personaId: null,
    habilitado: true,
    motivo: null,
    debeCambiarClave: false,
  };
  const catalogosRepo = {
    listar: async (c: string) =>
      c === "categorias_equipo"
        ? [
            {
              id: CAT,
              activo: true,
              valores: { nombre: "Camión Minero", nombre_flota: "VOLQUETE" },
            },
            {
              id: "inactiva",
              activo: false,
              valores: { nombre: "Grúa", nombre_flota: null },
            },
          ]
        : [],
  } as unknown as CatalogosRepositorio;

  it("junta errores del archivo y de la base, ordenados por fila", async () => {
    const enviados: number[] = [];
    const equipos = {
      importar: async ({ validas }: { validas: { fila: number }[] }) => {
        enviados.push(...validas.map((f) => f.fila));
        return ok({
          filas: [
            { fila: 2, accion: "CREADO" as const },
            { fila: 3, error: "HOROMETRO_MENOR" as const },
          ],
          categoriasCreadas: [],
          ubicacionesCreadas: [],
        });
      },
    } as unknown as EquiposRepositorio;
    const excel = {
      leer: async () => ok([]),
      leerHojas: async () =>
        ok([
          {
            nombre: "Equipos",
            filas: [
              ["Codigo", "Flota"],
              ["E1", "volquete"],
              ["E2", "Camión minero"],
              ["E3", "Grúa"],
            ],
          },
        ]),
    };
    const r = await importarEquipos(planificador, xlsx([["x"]]), {
      equipos,
      catalogos: catalogosRepo,
      excel,
    });
    expect(enviados).toEqual([2, 3]);
    expect(r.ok && r.value.creados).toBe(1);
    expect(r.ok && r.value.errores.map((e) => e.fila)).toEqual([3, 4]);
  });

  it("rechaza archivo grande o que no es xlsx sin leerlo; supervisor no importa", async () => {
    let leido = false;
    const repos = {
      equipos: {} as EquiposRepositorio,
      catalogos: catalogosRepo,
      excel: {
        leer: async () => ((leido = true), ok([])),
        leerHojas: async () => ((leido = true), ok([])),
      },
    };
    const grande = new Uint8Array(2 * 1024 * 1024 + 1);
    grande.set([0x50, 0x4b, 0x03, 0x04]);
    const g = await importarEquipos(planificador, grande, repos);
    expect(!g.ok && g.error.message).toBe("ARCHIVO_GRANDE");
    const csv = await importarEquipos(planificador, strToU8("a,b"), repos);
    expect(!csv.ok && csv.error.message).toBe("NO_XLSX");
    const s = await importarEquipos(
      { ...planificador, rol: "SUPERVISOR" },
      xlsx([["x"]]),
      repos,
    );
    expect(!s.ok && s.error.code).toBe("FORBIDDEN");
    expect(leido).toBe(false);
  });
});

describe("plantilla de importación", () => {
  const planificador: Actor = {
    id: "u1",
    email: "p@a.pe",
    rol: "PLANIFICADOR",
    empresaId: "0190a1b2-0000-7000-8000-00000000000a",
    personaId: null,
    habilitado: true,
    motivo: null,
    debeCambiarClave: false,
  };
  const repoCatalogos = {
    listar: async (cat: string) =>
      cat === "categorias_equipo"
        ? [
            {
              id: CAT,
              activo: true,
              valores: { nombre: "Volquete", tipo_medidor: "HORAS" },
            },
            {
              id: "x",
              activo: false,
              valores: { nombre: "Vieja", tipo_medidor: "HORAS" },
            },
          ]
        : [
            {
              id: UBI,
              activo: true,
              valores: { nombre: "Lomadas 4", tipo: "FRENTE" },
            },
          ],
  } as unknown as CatalogosRepositorio;

  it("se descarga, se llena y el importador la lee: columnas y una fila válida", async () => {
    const r = await plantillaImportacion(planificador, {
      catalogos: repoCatalogos,
    });
    if (!r.ok) throw r.error;
    const hojas = await lectorExcel.leerHojas(r.value.bytes);
    if (!hojas.ok) throw hojas.error;
    expect(hojas.value.map((h) => h.nombre)).toEqual([
      "Instrucciones",
      "Categorías",
      "Ubicaciones",
      "Equipos",
    ]);
    // Solo las activas, con su opción, bajo el encabezado; Equipos trae solo los encabezados.
    const [, cats, ubis, eqs] = hojas.value;
    expect(cats.filas).toEqual([
      ["NOMBRE", "SE MIDE EN"],
      ["Volquete", "Horas"],
    ]);
    expect(ubis.filas).toEqual([
      ["NOMBRE", "TIPO"],
      ["Lomadas 4", "Frente"],
    ]);
    expect(eqs.filas).toHaveLength(1);

    // Hojas de catálogo protegidas (columnas A:B libres para las nuevas) y desplegables en Equipos.
    const { unzipSync, strFromU8 } = await import("fflate");
    const zip = unzipSync(r.value.bytes);
    const xml = (n: number) => strFromU8(zip[`xl/worksheets/sheet${n}.xml`]);
    expect(xml(2)).toContain("<sheetProtection");
    expect(xml(2)).toContain('style="8"');
    // Las guardadas llevan su bloqueo explícito (no dependen del estilo de la columna).
    expect(xml(2)).toContain('<c r="A2" t="inlineStr" s="9">');
    expect(xml(2)).toContain('<c r="A1" t="inlineStr" s="10">');
    expect(xml(2)).toContain('sqref="B2:B202"');
    expect(xml(4)).not.toContain("<sheetProtection");
    expect(xml(4)).toContain("<formula1>'Categorías'!$A$2:$A$202</formula1>");
    expect(xml(4)).toContain(
      "&quot;Operativo,Inoperativo,En mantenimiento&quot;",
    );

    // Se llena una fila con esos mismos encabezados (y una categoría nueva) y pasa la validación.
    const fila = [
      "EQ-09",
      "Grúa",
      "Lomadas 4",
      "CAT",
      "777",
      "SN1",
      1500,
      "Operativo",
      "X-9",
    ];
    const prep = preparar(
      [
        { ...cats, filas: [...cats.filas, ["grúa", "Horas"]] },
        { ...eqs, filas: [...eqs.filas, fila] },
      ],
      {
        categorias: new Map([["volquete", activa(CAT)]]),
        ubicaciones: catalogos.ubicaciones,
      },
    );
    expect(prep.ok && prep.errores).toEqual([]);
    expect(prep.ok && prep.categorias).toEqual([
      { nombre: "Grúa", tipoMedidor: "HORAS" },
    ]);
    expect(prep.ok && prep.validas[0].equipo).toMatchObject({
      codigo: "EQ-09",
      categoria: { nombre: "Grúa" },
      ubicacion: { id: UBI },
      numeroSerie: "SN1",
      horometro: 1500,
      estadoOperativo: "OPERATIVO",
      idExterno: "X-9",
    });
  });

  it("solo para quien puede crear equipos", async () => {
    const r = await plantillaImportacion(
      { ...planificador, rol: "SUPERVISOR" },
      { catalogos: repoCatalogos },
    );
    expect(!r.ok && r.error.code).toBe("FORBIDDEN");
  });
});
