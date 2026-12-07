import { unzipSync } from "fflate";
import { readSheet } from "read-excel-file/node";
import sharp from "sharp";
import { pdfF40 } from "@/modules/intervenciones/application/pdf-f40";
import { armarVistaPrevia } from "@/modules/intervenciones/application/vista-previa";
import { describe, expect, it } from "vitest";
import { puede } from "@/modules/identidad/domain/permisos";
import { CODIGO_SIN_CONFIGURAR } from "@/modules/identidad/domain/codigos-operaciones";
import {
  diaPorDefecto,
  filtrar,
  resumen,
  tiraSemana,
} from "@/modules/intervenciones/domain/listado";
import {
  horasRealesValidas,
  puedeCorregir,
  puedeValidar,
} from "@/modules/intervenciones/domain/acceso";
import {
  cerrarIntervencion,
  cerrarOtConReporte,
  darVbIntervencion,
  editarIntervencion,
  exportarDiario,
  exportarF40,
  exportarMensual,
  importarIntervenciones,
  iniciarIntervencion,
  listarIntervenciones,
  rankingIntervenciones,
  registrarIntervencion,
  reporteIntervenciones,
} from "@/modules/intervenciones/application/casos-uso";
import {
  cerrarSchema,
  cerrarOtSchema,
  registrarSchema,
  vistaPreviaSchema,
  iniciarSchema,
  type CerrarEntrada,
  type IniciarEntrada,
} from "@/modules/intervenciones/application/esquemas";
import { pdfDiario } from "@/modules/intervenciones/application/pdf-diario";
import { hojasMensual } from "@/modules/intervenciones/application/reportes";
import type {
  Intervencion,
  IntervencionDetalle,
  ReposIntervenciones,
} from "@/modules/intervenciones/application/repositorios";
import {
  ahoraEn,
  duracionHoras,
  esFechaHora,
} from "@/modules/intervenciones/domain/duracion";
import {
  COLUMNAS_PLANTILLA,
  prepararImportacion,
} from "@/modules/intervenciones/domain/importacion";
import { rankingFallas } from "@/modules/intervenciones/domain/ranking-fallas";
import {
  esPlanificado,
  generaEngrase,
} from "@/modules/intervenciones/domain/reglas-motivo";
import { revisarIntervencion } from "@/modules/intervenciones/domain/revision-intervencion";
import {
  consultaIntervencionesAParams,
  leerConsultaIntervenciones,
} from "@/modules/intervenciones/application/esquemas";
import { textoPdf } from "@/shared/exportar/pdf";
import { crearXlsx, neutralizar } from "@/shared/exportar/xlsx";
import type { Actor } from "@/shared/kernel/actor";
import { ok } from "@/shared/kernel/result";
import { jpg } from "../imagenes";

describe("duración y fecha-hora", () => {
  it("sin cruce, cruzando la medianoche y cruzando varios días", () => {
    expect(duracionHoras("2026-11-19T08:00", "2026-11-19T12:30")).toBe(4.5);
    expect(duracionHoras("2026-11-19T22:00", "2026-11-20T02:00")).toBe(4);
    expect(duracionHoras("2026-11-30T20:00", "2026-12-02T08:00")).toBe(36);
    expect(duracionHoras("2026-11-19T10:00", "2026-11-19T09:00")).toBe(-1);
  });
  it("valida fechas y horas imposibles", () => {
    expect(esFechaHora("2026-11-19T08:30")).toBe(true);
    expect(esFechaHora("2026-02-30T08:30")).toBe(false);
    expect(esFechaHora("2026-11-19T24:00")).toBe(false);
    expect(esFechaHora("2026-11-19 08:30")).toBe(false);
  });
  it("ahora en la zona de la empresa (Lima es UTC-5)", () => {
    expect(ahoraEn("America/Lima", new Date("2026-11-20T03:15:00Z"))).toBe(
      "2026-11-19T22:15",
    );
  });
});

describe("motivo", () => {
  it("MCI nunca es planificado; PM y engrase sí; engrase genera engrase", () => {
    expect(esPlanificado("MCI")).toBe(false);
    expect(esPlanificado("MCP")).toBe(false);
    expect(esPlanificado("PM2")).toBe(true);
    expect(esPlanificado("ENGRASE")).toBe(true);
    // Motivos del F-40 agregados en la mejora de intervenciones.
    expect(esPlanificado("INSPECCION")).toBe(true);
    expect(esPlanificado("BACKLOG")).toBe(true);
    expect(esPlanificado("CAMPANA")).toBe(true);
    expect(generaEngrase("ENGRASE")).toBe(true);
    expect(generaEngrase("MCI")).toBe(false);
  });
});

describe("revisión de la parada", () => {
  const base = {
    id: "p",
    equipoId: "eq",
    motivo: "MCI",
    inicio: "2026-11-19T08:00",
    fin: "2026-11-19T10:00",
    horometroInicio: 100,
    horometroFin: 102,
  };
  const codigos = (a: ReturnType<typeof revisarIntervencion>) =>
    a.map((x) => `${x.codigo}${x.bloquea ? "!" : ""}`);

  it("sin problemas no hay avisos", () => {
    expect(revisarIntervencion(base, [])).toEqual([]);
  });
  it("salida igual o anterior a la parada bloquea", () => {
    expect(
      codigos(revisarIntervencion({ ...base, fin: base.inicio }, [])),
    ).toEqual(["SALIDA_ANTES!"]);
  });
  it("horómetro de salida igual o menos de 1 sobre la parada bloquea", () => {
    expect(
      codigos(revisarIntervencion({ ...base, horometroFin: 100 }, [])),
    ).toEqual(["HOROMETRO_BAJA!"]);
    expect(
      codigos(revisarIntervencion({ ...base, horometroFin: 100.5 }, [])),
    ).toEqual(["HOROMETRO_BAJA!"]);
    expect(revisarIntervencion({ ...base, horometroFin: 101 }, [])).toEqual([]);
  });
  it("en equipos por horas la diferencia no pasa de 24; en km no hay tope", () => {
    const horas = { ...base, medidor: "HORAS" as const };
    expect(
      codigos(revisarIntervencion({ ...horas, horometroFin: 125 }, [])),
    ).toEqual(["HOROMETRO_DIFERENCIA_MAXIMA!"]);
    expect(revisarIntervencion({ ...horas, horometroFin: 124 }, [])).toEqual(
      [],
    );
    expect(
      revisarIntervencion(
        { ...base, medidor: "KILOMETROS", horometroFin: 500 },
        [],
      ),
    ).toEqual([]);
  });
  it("horómetro de salida menor bloquea", () => {
    expect(
      codigos(revisarIntervencion({ ...base, horometroFin: 99 }, [])),
    ).toEqual(["HOROMETRO_BAJA!"]);
  });
  it("duplicado (mismo equipo, motivo y hora) bloquea; otro motivo no es duplicado", () => {
    const otra = {
      id: "o",
      equipoId: "eq",
      motivo: "MCI",
      inicio: base.inicio,
      fin: null,
    };
    expect(codigos(revisarIntervencion(base, [otra]))).toEqual([
      "DUPLICADO!",
      "CRUCE",
    ]);
    expect(
      codigos(revisarIntervencion(base, [{ ...otra, motivo: "PM1" }])),
    ).toEqual(["CRUCE"]);
  });
  it("cruce: se avisa sin bloquear; otro equipo, contigua o la misma parada no cuentan", () => {
    const o = {
      id: "o",
      equipoId: "eq",
      motivo: "PM1",
      inicio: "2026-11-19T09:00",
      fin: "2026-11-19T11:00",
    };
    expect(codigos(revisarIntervencion(base, [o]))).toEqual(["CRUCE"]);
    expect(revisarIntervencion(base, [{ ...o, equipoId: "otro" }])).toEqual([]);
    expect(
      revisarIntervencion(base, [
        { ...o, inicio: "2026-11-19T10:00", fin: "2026-11-19T12:00" },
      ]),
    ).toEqual([]);
    expect(revisarIntervencion(base, [{ ...o, id: "p" }])).toEqual([]);
    // Abierta (sin fin) se cruza con todo lo posterior a su inicio.
    expect(
      codigos(
        revisarIntervencion(base, [
          { ...o, inicio: "2026-11-01T00:00", fin: null },
        ]),
      ),
    ).toEqual(["CRUCE"]);
  });
  it("todas las que bloquean a la vez (un tramo inválido no se cruza)", () => {
    const otra = {
      id: "o",
      equipoId: "eq",
      motivo: "MCI",
      inicio: base.inicio,
      fin: null,
    };
    expect(
      codigos(
        revisarIntervencion(
          { ...base, fin: "2026-11-19T07:00", horometroFin: 1 },
          [otra],
        ),
      ),
    ).toEqual(["SALIDA_ANTES!", "HOROMETRO_BAJA!", "DUPLICADO!"]);
  });
});

describe("ranking de fallas", () => {
  const p = (equipoId: string, inicio: string, plan = false, horas = 1) => ({
    equipoId,
    equipo: equipoId.toUpperCase(),
    esPlanificado: plan,
    inicio,
    duracionHoras: horas,
  });
  const periodo = { desde: "2026-11-01", hasta: "2026-11-30" };
  it("por cantidad de no planificadas, solo del periodo", () => {
    const r = rankingFallas(
      [
        p("b", "2026-11-02T08:00"),
        p("b", "2026-11-03T08:00"),
        p("a", "2026-11-04T08:00", false, 10),
        p("a", "2026-11-05T08:00", true, 50),
        p("c", "2026-10-31T23:59"),
        p("c", "2026-12-01T00:00"),
      ],
      periodo,
    );
    expect(r.map((x) => [x.equipo, x.fallas, x.horas])).toEqual([
      ["B", 2, 2],
      ["A", 1, 10],
    ]);
  });
  it("empates: más horas primero, luego código; equipos sin fallas al final con 0", () => {
    const r = rankingFallas(
      [
        p("z", "2026-11-02T08:00", false, 1),
        p("y", "2026-11-02T08:00", false, 1),
        p("x", "2026-11-02T08:00", false, 3),
      ],
      periodo,
      [
        { id: "w", codigo: "W" },
        { id: "y", codigo: "Y" },
      ],
    );
    expect(r.map((x) => `${x.equipo}:${x.fallas}`)).toEqual([
      "X:1",
      "Y:1",
      "Z:1",
      "W:0",
    ]);
  });
});

describe("importación Excel", () => {
  const enc = [
    "ID_IMPORTACION",
    "EQUIPO",
    "MOTIVO",
    "INICIO",
    "FIN",
    "HOROMETRO_INICIO",
    "HOROMETRO_FIN",
    "DESCRIPCION",
    "RESPONSABLE",
    "HALLAZGO",
  ];
  const fila = (id: string, extra: Partial<Record<number, unknown>> = {}) => {
    const f: unknown[] = [
      id,
      "EQ-1",
      "MCI",
      "2026-11-19 08:00",
      "19/11/2026 10:30",
      100,
      "102.5",
      "Cambio",
      "Tito Tec",
      "",
    ];
    for (const [i, v] of Object.entries(extra)) f[Number(i)] = v;
    return f;
  };
  it("acepta fechas en texto o Date de Excel y números", () => {
    const r = prepararImportacion(
      [
        enc,
        fila("A"),
        fila("B", {
          3: new Date("2026-11-18T22:00:00Z"),
          4: new Date("2026-11-19T02:00:00Z"),
        }),
      ],
      1000,
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.errores).toEqual([]);
    expect(r.validas[0]).toMatchObject({
      inicio: "2026-11-19T08:00",
      fin: "2026-11-19T10:30",
      horometroFin: 102.5,
    });
    expect(r.validas[1]).toMatchObject({
      inicio: "2026-11-18T22:00",
      fin: "2026-11-19T02:00",
    });
  });
  it("fórmulas, fechas imposibles, salida antes, horómetro que baja e ID repetido: error por fila", () => {
    const r = prepararImportacion(
      [
        enc,
        fila("A"),
        fila("B", { 7: '=HYPERLINK("x")' }),
        fila("C", { 3: "31/02/2026 08:00" }),
        fila("D", { 4: "2026-11-19 07:00" }),
        fila("E", { 6: 50 }),
        fila("A"),
        fila("F", { 6: "1,500" }),
        ["", "", ""],
      ],
      1000,
    );
    if (!r.ok) throw new Error(r.error);
    expect(r.validas.map((v) => v.idImportacion)).toEqual(["A"]);
    expect(r.errores.map((e) => e.fila)).toEqual([3, 4, 5, 6, 7, 8]);
    expect(r.errores[0].motivo).toMatch(/fórmula/);
    expect(r.errores[4].motivo).toMatch(/repite/);
  });
  it("sin columnas, vacío o demasiadas filas se rechaza entero", () => {
    expect(prepararImportacion([["EQUIPO"], ["x"]], 1000)).toEqual({
      ok: false,
      error: "COLUMNAS",
    });
    expect(prepararImportacion([enc], 1000)).toEqual({
      ok: false,
      error: "VACIO",
    });
    expect(prepararImportacion([enc, fila("A"), fila("B")], 1)).toEqual({
      ok: false,
      error: "DEMASIADAS_FILAS",
    });
  });
});

const intervencion = (extra: Partial<Intervencion> = {}): Intervencion => ({
  id: "0190a1b2-0000-7000-8000-000000000001",
  codigo: "ST-000001",
  equipoId: "eq",
  equipo: "EQ-1",
  motivoCodigo: "MCI",
  motivo: "Correctivo inmediato",
  esPlanificado: false,
  inicio: "2026-11-19T08:00",
  fin: "2026-11-19T10:00",
  duracionHoras: 2,
  horometroInicio: 100,
  horometroFin: 102,
  responsableId: null,
  responsable: "Taller (Pérez) & Hijos",
  descripcion: "=SUMA(A1) cambio de manguera",
  areaDemora: null,
  areaDemoraOtro: null,
  areaParada: "MANTENIMIENTO",
  areaParadaOtro: null,
  estado: "CERRADA",
  cruceConfirmado: false,
  backlog: null,
  creadoPor: "u-TECNICO",
  supervisorId: null,
  version: 1,
  tipoParada: "NO_PLANIFICADA",
  turno: "DIA",
  lugar: null,
  frente: null,
  horasReales: null,
  observaciones: null,
  sintoma: null,
  motivoOtro: null,
  supervisor: null,
  vbEstado: null,
  vbNota: null,
  sistema: null,
  flota: "Camión",
  creadoEn: "2026-11-19T10:05",
  nFotos: 0,
  ...extra,
});

describe("exportación: mismas filas que la consulta", () => {
  const filas = [
    intervencion(),
    intervencion({
      id: "2",
      codigo: "ST-000002",
      equipo: "EQ-2",
      equipoId: "eq2",
      motivoCodigo: "PM1",
      esPlanificado: true,
      estado: "ABIERTA",
      fin: null,
      duracionHoras: null,
      horometroFin: null,
      descripcion: null,
    }),
  ];

  it("Excel: neutraliza fórmulas y se relee con el mismo contenido", async () => {
    expect(neutralizar("=1+1")).toBe("'=1+1");
    expect(neutralizar("@x")).toBe("'@x");
    expect(neutralizar("normal")).toBe("normal");
    const hojas = hojasMensual("2026-11", filas);
    const bytes = crearXlsx(hojas);
    const detalle = await readSheet(Buffer.from(bytes), 3);
    expect(detalle.length).toBe(filas.length + 1);
    expect(detalle.map((f) => f[0])).toEqual([
      "Código",
      "ST-000001",
      "ST-000002",
    ]);
    expect(detalle[1][11]).toBe("'=SUMA(A1) cambio de manguera");
    expect(detalle[1][7]).toBe(2);
    const resumen = await readSheet(Buffer.from(bytes), 2);
    expect(resumen.slice(1).map((f) => [f[0], f[1], f[3], f[5]])).toEqual([
      ["EQ-1", 1, 1, 1],
      ["EQ-2", 1, 0, null],
    ]);
  });

  it("PDF del día: formato del modelo, resumen y texto escapado", () => {
    const pdf = Buffer.from(
      pdfDiario(
        { empresa: "Minera <Sur>", emitidoPor: "Ana Pérez" },
        "2026-11-19",
        filas,
      ),
    ).toString("latin1");
    expect(pdf.startsWith("%PDF")).toBe(true);
    expect(pdf.trimEnd().endsWith("%%EOF")).toBe(true);
    for (const t of [
      "REPORTE DIARIO DE MANTENIMIENTO",
      "Minera <Sur>",
      "Fecha: 19/11/2026",
      "Emitido por: Ana Pérez",
      "RESUMEN DEL DIA",
      "1 cerrada, 1 abierta",
      "1 / 1",
      "MCI 1, PM1 1",
      "INTERVENCIONES",
      "Planner de mantenimiento",
      "Supervisor (V.B.)",
      "Pagina 1 de 1",
    ]) {
      expect(pdf, t).toContain(textoPdf(t));
    }
    // Cada intervención con su encabezado (ordenadas por hora) y el texto escapado.
    expect(pdf).toContain(
      textoPdf("1. EQ-1 Camión | MCI | No planificada").slice(1, -1),
    );
    expect(pdf).toContain("Taller \\(Pérez\\) & Hijos".replace("é", "\xe9"));
  });

  it("PDF del día con muchas intervenciones: varias páginas y el xref apunta a cada objeto", () => {
    const muchas = Array.from({ length: 120 }, (_, i) =>
      intervencion({
        id: String(i),
        codigo: `ST-${String(i).padStart(6, "0")}`,
      }),
    );
    const pdf = Buffer.from(
      pdfDiario({ empresa: "X", emitidoPor: null }, "2026-11-19", muchas),
    ).toString("latin1");
    const paginas = Number(/\/Count (\d+)/.exec(pdf)![1]);
    expect(paginas).toBeGreaterThan(2);
    const xref = Number(/startxref\n(\d+)/.exec(pdf)![1]);
    expect(pdf.slice(xref, xref + 4)).toBe("xref");
    const offsets = [...pdf.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map(
      (m) => Number(m[1]),
    );
    offsets.forEach((o, i) =>
      expect(pdf.slice(o).startsWith(`${i + 1} 0 obj`)).toBe(true),
    );
    expect(pdf).toContain(textoPdf(`Pagina 1 de ${paginas}`));
  });
});

const A = "0190a1b2-0000-7000-8000-00000000000a";
const UUID = "0190a1b2-0000-7000-8000-000000000001";
const AHORA = new Date("2026-11-19T17:00:00Z"); // 12:00 en Lima

// Lo que agrega el detalle del F-40 (vacío: intervención sin cerrar).
const F40_VACIO = {
  fotos: [],
  motivoId: "m-mci",
  lugarId: null,
  frenteId: null,
  sistemas: [],
  tareas: [],
  materiales: [],
  firmas: [],
  historial: [],
  vbPor: null,
  vbEn: null,
  cierraBacklog: null,
  analisis: null,
  pendientes: [],
  registroEngraseId: null,
};

const actor = (rol: string): Actor => ({
  id: `u-${rol}`,
  email: "x@a.pe",
  rol,
  empresaId: A,
  personaId: `p-${rol}`,
  habilitado: true,
  motivo: null,
  debeCambiarClave: false,
});

function repos(
  opciones: {
    otras?: Intervencion[];
    detalle?: IntervencionDetalle | null;
    // Código del F-40 de la empresa (por defecto ya cargado).
    codigo?: string;
  } = {},
) {
  const llamadas: string[] = [];
  const filtros: unknown[] = [];
  const r: ReposIntervenciones = {
    lector: {
      reporte: async (f) => {
        filtros.push(f);
        return opciones.otras ?? [];
      },
      ranking: async (p) => {
        filtros.push({ ranking: p });
        return opciones.otras ?? [];
      },
      obtener: async () => opciones.detalle ?? null,
      opciones: async () => ({
        empresa: "Minera Sur",
        codigoRegistroIntervencion: "SGIF-FOR-MTTO-40",
        equipos: [
          {
            id: "eq",
            codigo: "EQ-1",
            categoria: "Camión",
            movilizado: true,
            horometro: 100,
            frenteId: null,
            lugarId: null,
            tipoMedidor: "HORAS",
          },
        ],
        motivos: [
          {
            id: "m-mci",
            codigo: "MCI",
            nombre: "Correctivo",
            esPlanificado: false,
          },
        ],
        personas: [],
        lugares: [],
        frentes: [],
        sistemas: [],
        supervisores: [],
        tiposGrasa: [],
      }),
      motivo: async (id) =>
        id === "m-mci"
          ? { id, codigo: "MCI", nombre: "Correctivo", esPlanificado: false }
          : null,
      empresaPdf: async () => ({
        nombre: "Minera Sur",
        codigo: opciones.codigo ?? "SGIF-FOR-MTTO-40",
      }),
      catalogosPdf: async () => ({ motivos: [], sistemas: [] }),
      urls: async () => ({}),
      miFirma: async () => null,
      archivos: async () => new Map(),
    },
    intervenciones: {
      iniciar: async (_d, fotos, confirmar) => {
        llamadas.push(`iniciar:${fotos.length}:${confirmar}`);
        return ok({ id: UUID });
      },
      cerrar: async (_id, _d, _f, confirmar) => {
        llamadas.push(`cerrar:${confirmar}`);
        return ok(undefined);
      },
      registrar: async () => ok({ id: UUID, codigo: "ST-000001" }),
      editar: async () => ok(undefined),
      darVb: async (_id, aprobar) => {
        llamadas.push(`vb:${aprobar}`);
        return ok(undefined);
      },
      eliminar: async () => ok(undefined),
      cerrarOt: async () => ok({ id: UUID }),
      importar: async (filas) =>
        ok([
          {
            fila: filas[0].fila,
            accion: "CREADO" as const,
            cruce: true,
          },
          { fila: filas[1].fila, accion: "OMITIDO" as const },
        ]),
    },
    trabajos: {
      lector: {
        listar: async () => [],
        obtener: async () => null,
        opciones: async () => ({ equipos: [], sistemas: [] }),
        responsables: async () => [],
        empresa: async () => ({
          planificadorPuedeValidar: false,
          zonaHoraria: "America/Lima",
          codigoRegistroIntervencion: opciones.codigo ?? "SGIF-FOR-MTTO-40",
        }),
        miFirma: async () => null,
      },
      trabajos: {
        subirImagen: async (_e, carpeta) => {
          llamadas.push(`subir:${carpeta}`);
          return ok(`${A}/${carpeta}/x.jpg`);
        },
        crear: async (datos, _f, clave) => {
          llamadas.push(
            `backlog:${clave}:${datos.intervencionId}:${datos.fechaObservacion}`,
          );
          return ok({ id: "bk" });
        },
        editar: async () => ok(undefined),
        abrirOt: async () => ok(undefined),
        crearRequisicion: async () => ok(undefined),
        cambiarRequisicion: async () => ok(undefined),
        cerrar: async () => ok(undefined),
        validar: async () => ok(undefined),
        reabrir: async () => ok(undefined),
        guardarFirma: async () => ok(undefined),
      },
    },
    excel: {
      leerHojas: async () => ok([]),
      leer: async () =>
        ok([
          [
            "ID_IMPORTACION",
            "EQUIPO",
            "MOTIVO",
            "INICIO",
            "FIN",
            "HOROMETRO_INICIO",
            "HOROMETRO_FIN",
            "DESCRIPCION",
            "RESPONSABLE",
          ],
          [
            "A",
            "EQ-1",
            "MCI",
            "2026-11-19 08:00",
            "2026-11-19 09:00",
            1,
            2,
            "x",
            "Tito",
          ],
          [
            "B",
            "EQ-1",
            "MCI",
            "2026-11-18 08:00",
            "2026-11-18 09:00",
            1,
            2,
            "x",
            "Tito",
          ],
          [
            "C",
            "EQ-1",
            "MCI",
            "2026-11-18 08:00",
            "2026-11-18 07:00",
            1,
            2,
            "x",
            "Tito",
          ],
        ]),
    },
  };
  return { r, llamadas, filtros };
}

const inicio = (extra: Partial<IniciarEntrada> = {}): IniciarEntrada => ({
  ...iniciarSchema.parse({
    equipoId: UUID,
    motivoId: UUID,
    inicio: "2026-11-19T08:00",
    horometroInicio: "100",
    responsableId: "",
    responsableExterno: "Taller X",
    tipoParada: "NO_PLANIFICADA",
    turno: "DIA",
    lugarId: UUID,
    frenteId: UUID,
    sintoma: "",
    clave: UUID,
  }),
  equipoId: "eq",
  motivoId: "m-mci",
  ...extra,
});

describe("casos de uso", () => {
  it("iniciar: no en el futuro; el cruce se pide confirmar; confirmado sube fotos a intervenciones", async () => {
    const { r, llamadas } = repos({
      otras: [
        intervencion({
          estado: "ABIERTA",
          fin: null,
          motivoCodigo: "PM1",
          inicio: "2026-11-19T06:00",
        }),
      ],
    });
    const f = await iniciarIntervencion(
      actor("TECNICO"),
      inicio({ inicio: "2026-11-19T12:01" }),
      [],
      r,
      AHORA,
    );
    expect(f.ok || f.error.message).toBe("fecha_futura");
    const c = await iniciarIntervencion(
      actor("TECNICO"),
      inicio(),
      [],
      r,
      AHORA,
    );
    expect(c.ok || c.error.message).toBe("cruce");
    const s = await iniciarIntervencion(
      actor("TECNICO"),
      inicio({ confirmarCruce: true }),
      [jpg(640, 480)],
      r,
      AHORA,
    );
    expect(s.ok).toBe(true);
    expect(llamadas).toEqual(["subir:intervenciones", "iniciar:1:true"]);
  });

  it("sin código de registro de intervenciones no se crea nada ni se suben fotos", async () => {
    const { r, llamadas } = repos({ codigo: CODIGO_SIN_CONFIGURAR });
    const i = await iniciarIntervencion(
      actor("TECNICO"),
      inicio({ confirmarCruce: true }),
      [jpg(640, 480)],
      r,
      AHORA,
    );
    expect(i.ok || i.error.code).toBe("SIN_CODIGO");
    const m = await importarIntervenciones(
      actor("PLANIFICADOR"),
      new Uint8Array([0x50, 0x4b, 3, 4]),
      r,
    );
    expect(m.ok || m.error.code).toBe("SIN_CODIGO");
    expect(llamadas).toEqual([]);
  });

  it("iniciar: duplicado bloquea aunque se confirme; el gerente no registra", async () => {
    const { r } = repos({
      otras: [
        intervencion({ inicio: "2026-11-19T08:00", fin: "2026-11-19T09:00" }),
      ],
    });
    const d = await iniciarIntervencion(
      actor("SUPERVISOR"),
      inicio({ confirmarCruce: true }),
      [],
      r,
      AHORA,
    );
    expect(d.ok || d.error.message).toBe("duplicado");
    const g = await iniciarIntervencion(
      actor("GERENTE"),
      inicio(),
      [],
      r,
      AHORA,
    );
    expect(g.ok || g.error.code).toBe("FORBIDDEN");
  });

  const cierre = (extra: Partial<CerrarEntrada> = {}): CerrarEntrada => ({
    ...cerrarSchema.parse({
      intervencionId: UUID,
      fin: "2026-11-19T11:00",
      horometroFin: "104",
      horasReales: "2",
      tipoParada: "NO_PLANIFICADA",
      motivoId: UUID,
      motivoOtro: "",
      turno: "DIA",
      lugar: "Taller",
      frente: "Frente Norte",
      areaParada: "MANTENIMIENTO",
      areaParadaOtro: "",
      areaDemora: "OTROS",
      areaDemoraOtro: "Logística E2E",
      supervisorId: UUID,
      sistemas: [UUID],
      sistemaOtro: "",
      tareas: [{ descripcion: "Cambio" }],
      materiales: [],
      observaciones: "",
      engrase: null,
      fotosMeta: [],
      clave: UUID,
    }),
    ...extra,
  });
  const abierta: IntervencionDetalle = {
    ...intervencion({
      estado: "ABIERTA",
      fin: null,
      duracionHoras: null,
      horometroFin: null,
    }),
    ...F40_VACIO,
  };

  it("cerrar: salida antes y horómetro que baja bloquean; ya cerrada es conflicto", async () => {
    const { r, llamadas } = repos({ detalle: abierta });
    const a = await cerrarIntervencion(
      actor("TECNICO"),
      cierre({ fin: "2026-11-19T07:00" }),
      [],
      r,
      AHORA,
    );
    expect(a.ok || a.error.message).toBe("salida_antes");
    const b = await cerrarIntervencion(
      actor("TECNICO"),
      cierre({ horometroFin: 99 }),
      [],
      r,
      AHORA,
    );
    expect(b.ok || b.error.message).toBe("horometro_baja");
    expect(
      (await cerrarIntervencion(actor("TECNICO"), cierre(), [], r, AHORA)).ok,
    ).toBe(true);
    expect(llamadas).toEqual(["cerrar:false"]);
    const c = await cerrarIntervencion(
      actor("TECNICO"),
      cierre(),
      [],
      repos({ detalle: { ...abierta, estado: "CERRADA" } }).r,
      AHORA,
    );
    expect(c.ok || c.error.code).toBe("CONFLICT");
  });

  it("cerrar: máximo 6 fotos entre todas", async () => {
    const llena = {
      ...abierta,
      fotos: Array.from({ length: 6 }, (_, i) => ({
        id: String(i),
        ruta: `x/${i}.jpg`,
        url: null,
        etapa: "DESPUES" as const,
        descripcion: null,
      })),
    };
    const x = await cerrarIntervencion(
      actor("TECNICO"),
      cierre(),
      [jpg(640, 480)],
      repos({ detalle: llena }).r,
      AHORA,
    );
    expect(x.ok || x.error.message).toBe("fotos_maximo");
  });

  it("importar: resume creadas, ya importadas, cruces y errores; el técnico no importa", async () => {
    const xlsx = crearXlsx([{ nombre: "x", filas: [["a"]] }]);
    const { r } = repos();
    const x = await importarIntervenciones(actor("PLANIFICADOR"), xlsx, r);
    expect(x.ok && x.value).toEqual({
      creadas: 1,
      repetidas: 1,
      conCruce: 1,
      errores: [
        { fila: 4, motivo: "La salida debe ser posterior a la parada." },
      ],
    });
    const t = await importarIntervenciones(actor("TECNICO"), xlsx, r);
    expect(t.ok || t.error.code).toBe("FORBIDDEN");
    const s = await importarIntervenciones(actor("SUPERVISOR"), xlsx, r);
    expect(s.ok || s.error.code).toBe("FORBIDDEN");
    const n = await importarIntervenciones(
      actor("PLANIFICADOR"),
      new Uint8Array([1, 2, 3, 4, 5]),
      r,
    );
    expect(n.ok || n.error.message).toBe("NO_XLSX");
  });

  it("reportes: rango máximo de 366 días; el ranking usa su consulta de toda la empresa", async () => {
    const { r, filtros } = repos({ otras: [intervencion()] });
    const largo = await reporteIntervenciones(
      actor("GERENTE"),
      { desde: "2025-01-01", hasta: "2026-11-19" },
      r,
    );
    expect(largo.ok || largo.error.message).toBe("rango_no_valido");
    const rk = await rankingIntervenciones(
      actor("GERENTE"),
      { desde: "2026-11-01", hasta: "2026-11-30" },
      r,
    );
    expect(rk.ok && rk.value).toEqual([
      { equipoId: "eq", equipo: "EQ-1", fallas: 1, horas: 2 },
    ]);
    const perfil = Promise.resolve({ empresa: "Minera Sur", nombre: "Ana" });
    const pdf = await exportarDiario(actor("GERENTE"), "2026-11-19", r, perfil);
    expect(pdf.ok && pdf.value.nombre).toBe("reporte-diario-2026-11-19.pdf");
    const xl = await exportarMensual(actor("GERENTE"), "2026-02", r);
    expect(xl.ok && xl.value.nombre).toBe("intervenciones-2026-02.xlsx");
    expect(filtros).toEqual([
      { ranking: { desde: "2026-11-01", hasta: "2026-11-30" } },
      { desde: "2026-11-19", hasta: "2026-11-19" },
      { desde: "2026-02-01", hasta: "2026-02-28" },
    ]);
    const sin = await exportarDiario(null, "2026-11-19", r, perfil);
    expect(sin.ok || sin.error.code).toBe("UNAUTHENTICATED");
  });
});

describe("acceso a intervenciones", () => {
  it("recurso propio: técnico y supervisor registran y corrigen; el gerente solo lee; solo el planificador elimina", () => {
    expect(puede("TECNICO", "crear", "intervenciones")).toBe(true);
    expect(puede("TECNICO", "editar", "intervenciones")).toBe(true);
    expect(puede("SUPERVISOR", "editar", "intervenciones")).toBe(true);
    expect(puede("GERENTE", "leer", "intervenciones")).toBe(true);
    expect(puede("GERENTE", "crear", "intervenciones")).toBe(false);
    expect(puede("PLANIFICADOR", "dar_baja", "intervenciones")).toBe(true);
    expect(puede("SUPERVISOR", "dar_baja", "intervenciones")).toBe(false);
    expect(puede("SUPERADMIN", "leer", "intervenciones")).toBe(false);
  });

  it("corrige quien la creó o su responsable; el supervisor asignado no; el planificador sí", () => {
    const i = { creadoPor: "u-1", responsableId: "p-2" };
    const yo = (id: string, rol: string, personaId: string | null) => ({
      id,
      rol,
      personaId,
    });
    expect(puedeCorregir(yo("u-1", "TECNICO", "p-1"), i)).toBe(true);
    expect(puedeCorregir(yo("u-9", "TECNICO", "p-2"), i)).toBe(true);
    expect(puedeCorregir(yo("u-9", "TECNICO", "p-9"), i)).toBe(false);
    expect(puedeCorregir(yo("u-8", "SUPERVISOR", "p-8"), i)).toBe(false);
    expect(puedeCorregir(yo("u-7", "PLANIFICADOR", "p-7"), i)).toBe(true);
    expect(puedeCorregir(yo("u-6", "GERENTE", "p-6"), i)).toBe(false);
    expect(
      puedeCorregir(yo("u-1", "TECNICO", null), {
        creadoPor: null,
        responsableId: null,
      }),
    ).toBe(false);
  });
});

describe("V°B° y tiempo real", () => {
  const i = {
    creadoPor: "u-t",
    responsableId: "p-t",
    supervisorId: "u-s1",
    vbEstado: "PENDIENTE",
  };
  const yo = (id: string, rol: string, personaId: string) => ({
    id,
    rol,
    personaId,
  });
  it("valida el supervisor asignado o el planificador; nunca lo propio ni lo que no está pendiente", () => {
    expect(puedeValidar(yo("u-s1", "SUPERVISOR", "p-s1"), i)).toBe(true);
    expect(puedeValidar(yo("u-s2", "SUPERVISOR", "p-s2"), i)).toBe(false);
    expect(puedeValidar(yo("u-p", "PLANIFICADOR", "p-p"), i)).toBe(true);
    expect(puedeValidar(yo("u-t", "TECNICO", "p-t"), i)).toBe(false);
    expect(
      puedeValidar(yo("u-p", "PLANIFICADOR", "p-p"), {
        ...i,
        creadoPor: "u-p",
      }),
    ).toBe(false);
    expect(puedeValidar(yo("u-s1", "SUPERVISOR", "p-t"), i)).toBe(false);
    expect(
      puedeValidar(yo("u-s1", "SUPERVISOR", "p-s1"), {
        ...i,
        vbEstado: "OBSERVADO",
      }),
    ).toBe(false);
    expect(
      puedeValidar(yo("u-s1", "SUPERVISOR", "p-s1"), { ...i, vbEstado: null }),
    ).toBe(false);
  });
  it("tiempo real: mayor que cero y no más que el tiempo entre fechas", () => {
    expect(horasRealesValidas(1.5, 2)).toBe(true);
    expect(horasRealesValidas(2, 2)).toBe(true);
    expect(horasRealesValidas(2.01, 2)).toBe(false);
    expect(horasRealesValidas(0, 2)).toBe(false);
    expect(horasRealesValidas(3.33, 10 / 3)).toBe(true);
  });
});

describe("F-40: registrar, editar y V°B°", () => {
  const cerrada: IntervencionDetalle = {
    ...intervencion({ vbEstado: "PENDIENTE", supervisorId: "u-SUPERVISOR" }),
    ...F40_VACIO,
  };
  const f40 = {
    fin: "2026-11-19T10:00",
    horometroFin: "102",
    horasReales: "2",
    tipoParada: "NO_PLANIFICADA",
    motivoId: UUID,
    motivoOtro: "",
    turno: "DIA",
    lugar: "Taller",
    frente: "Frente Norte",
    areaParada: "MANTENIMIENTO",
    areaParadaOtro: "",
    areaDemora: "OTROS",
    areaDemoraOtro: "Logística E2E",
    supervisorId: UUID,
    sistemas: [UUID],
    sistemaOtro: "",
    tareas: [{ descripcion: "Cambio" }],
    materiales: [],
    observaciones: "",
    engrase: null,
    fotosMeta: [],
    clave: UUID,
  };

  it("vista previa (navegador): supervisor sin firma la bloquea; con firma arma el PDF sin guardar nada", async () => {
    const entrada = {
      ...vistaPreviaSchema.parse({
        ...f40,
        equipoId: UUID,
        inicio: "2026-11-19T08:00",
        horometroInicio: "100",
        responsableId: "",
        responsableExterno: "Taller X",
        quitarFotos: [],
      }),
      equipoId: "eq",
      motivoId: "m-mci",
      supervisorId: "u-sup",
    };
    const x = repos();
    const base = await x.r.lector.opciones();
    const contexto = (tieneFirma: boolean) => ({
      opciones: {
        ...base,
        supervisores: [
          { id: "u-sup", nombre: "Ana Supervisora", cargo: null, tieneFirma },
        ],
      },
      firmaPropia: null,
      ahora: "2026-11-19T12:00",
      nuevas: 0,
    });
    const r1 = armarVistaPrevia(entrada, contexto(false));
    expect(r1.ok || r1.error).toBe("supervisor_sin_firma");
    const r2 = armarVistaPrevia(entrada, contexto(true));
    expect(r2.ok).toBe(true);
    const pdf = r2.ok
      ? new TextDecoder("latin1").decode(
          pdfF40(r2.value, { empresa: "Minera Sur", codigo: "SGIF-FOR-MTTO-40", logo: null }, new Map()),
        )
      : "";
    expect(pdf.startsWith("%PDF")).toBe(true);
    expect(pdf).toContain("VISTA PREVIA");
    expect(pdf).toContain("FRENTE NORTE");
    expect(r2.ok && r2.value.responsable).toBe("Taller X");
    // Sin firmas aún: cargo y fecha avisan cuándo aparecen.
    const previa = r2.ok
      ? new TextDecoder("latin1").decode(
          pdfF40(
            r2.value,
            { empresa: "Minera Sur", codigo: "SGIF-FOR-MTTO-40", logo: null, vistaPrevia: true },
            new Map(),
          ),
        )
      : "";
    expect(previa).toContain("Aparece al guardar");
    expect(previa).toContain("Aparece con el V");
    expect(pdf).not.toContain("Aparece al guardar");
    // Revisa lo mismo que Guardar sin ir a la base: salida antes de la parada, horas de más.
    expect(
      armarVistaPrevia({ ...entrada, fin: "2026-11-19T07:00" }, contexto(true)),
    ).toEqual({ ok: false, error: "salida_antes" });
    expect(
      armarVistaPrevia({ ...entrada, horasReales: 99 }, contexto(true)),
    ).toEqual({ ok: false, error: "horas_reales" });
    expect(x.llamadas).toEqual([]);
  });

  it("registrar: el tiempo real no supera el de las fechas; sin sistema ni tarea no pasa el formulario", async () => {
    const entrada = {
      ...registrarSchema.parse({
        ...f40,
        equipoId: UUID,
        inicio: "2026-11-19T08:00",
        horometroInicio: "100",
        responsableId: "",
        responsableExterno: "Taller X",
        horasReales: "3",
      }),
      equipoId: "eq",
      motivoId: "m-mci",
    };
    const r = await registrarIntervencion(
      actor("TECNICO"),
      entrada,
      [],
      repos().r,
      AHORA,
    );
    expect(r.ok || r.error.message).toBe("horas_reales");
    const sin = registrarSchema.safeParse({
      ...f40,
      equipoId: UUID,
      inicio: "2026-11-19T08:00",
      horometroInicio: "100",
      responsableId: UUID,
      responsableExterno: "",
      sistemas: [],
      tareas: [],
    });
    expect(sin.success).toBe(false);
    const msgs = sin.success ? [] : sin.error.issues.map((i) => i.message);
    expect(msgs).toContain("Describe al menos un trabajo realizado.");
    expect(msgs).toContain("Marca al menos un sistema intervenido.");
  });

  it("editar: el supervisor asignado no corrige; quien la registró sí", async () => {
    const entrada = {
      ...cerrarSchema.parse({ ...f40, intervencionId: UUID }),
      version: 1,
      quitarFotos: [],
    };
    const s = await editarIntervencion(
      actor("SUPERVISOR"),
      entrada,
      [],
      repos({ detalle: cerrada }).r,
      AHORA,
    );
    expect(s.ok || s.error.code).toBe("FORBIDDEN");
    const t = await editarIntervencion(
      actor("TECNICO"),
      entrada,
      [],
      repos({ detalle: cerrada }).r,
      AHORA,
    );
    expect(t.ok).toBe(true);
  });

  it("V°B°: el supervisor asignado aprueba; el técnico no; si ya no está pendiente es conflicto", async () => {
    const { r, llamadas } = repos({ detalle: cerrada });
    const vb = { intervencionId: UUID, aprobar: true, nota: null, clave: UUID };
    expect((await darVbIntervencion(actor("SUPERVISOR"), vb, r)).ok).toBe(true);
    expect(llamadas).toEqual(["vb:true"]);
    const t = await darVbIntervencion(actor("TECNICO"), vb, r);
    expect(t.ok || t.error.code).toBe("FORBIDDEN");
    const ya = await darVbIntervencion(
      actor("SUPERVISOR"),
      vb,
      repos({ detalle: { ...cerrada, vbEstado: "APROBADO" } }).r,
    );
    expect(ya.ok || ya.error.code).toBe("CONFLICT");
  });
});

describe("PDF F-40 con el código de la empresa", () => {
  // JPEG mínimo (solo cabecera SOF0 de 4×2): basta para incrustarlo sin recomprimir.
  const jpeg = new Uint8Array([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0x02, 0x00, 0x04, 0x03, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0,
  ]);
  const aprobada: IntervencionDetalle = {
    ...intervencion({
      vbEstado: "APROBADO",
      horasReales: 1.5,
      lugar: "Campo",
      frente: "Lomadas 4",
    }),
    ...F40_VACIO,
    tareas: [{ descripcion: "Cambio de manguera", tecnico: "Tito", hh: 1.5 }],
    materiales: [
      {
        material: "Manguera 1/2",
        cantidad: 2,
        unidad: "UND",
        observacion: null,
      },
    ],
    sistemas: [{ sistemaId: null, nombre: "Motor" }],
    firmas: [
      {
        tipo: "RESPONSABLE",
        ruta: "f/r.png",
        nombre: "Tito Técnico",
        cargo: "Mecánico",
        url: null,
        fecha: "2026-11-19T10:00:00",
      },
      {
        tipo: "SUPERVISOR",
        ruta: "f/s.png",
        nombre: "Sara Sup",
        cargo: null,
        url: null,
        fecha: "2026-11-19T11:00:00",
      },
    ],
    fotos: [
      {
        id: "f1",
        ruta: "x/1.jpg",
        url: null,
        etapa: "ANTES",
        descripcion: "Fuga",
      },
    ],
  };

  it("una hoja con logo, campos, casillas con X, tareas, materiales y las dos firmas; las fotos en el anexo", async () => {
    const { r } = repos({ detalle: aprobada });
    r.lector.archivos = async (rutas) => new Map(rutas.map((x) => [x, jpeg]));
    const x = await exportarF40(actor("GERENTE"), UUID, r);
    expect(x.ok && x.value.nombre).toBe("ST-000001-SGIF-FOR-MTTO-40.pdf");
    const pdf = x.ok ? Buffer.from(x.value.bytes).toString("latin1") : "";
    for (const t of [
      "SISTEMA DE GESTIÓN MINERA SUR - REPORTE DE",
      "SGIF-FOR-MTTO-40",
      "ST-000001",
      "NO PLANIFICADA",
      "Cambio de manguera",
      "Manguera 1/2",
      "Tito Técnico",
      "Sara Sup",
      "ANEXOS - EVIDENCIA FOTOGRÁFICA",
      "Fuga",
    ]) {
      expect(pdf).toContain(textoPdf(t));
    }
    // Logo + 2 firmas + 1 foto.
    expect(pdf.match(/\/Subtype \/Image/g)?.length).toBe(4);
    expect(pdf).toContain("/Count 2");
  });

  it("el código del formato sale de la empresa: nombre del archivo, encabezado y pie", async () => {
    const { r } = repos({ detalle: aprobada, codigo: "MS-F40-V2" });
    r.lector.archivos = async () => new Map();
    const x = await exportarF40(actor("GERENTE"), UUID, r);
    expect(x.ok && x.value.nombre).toBe("ST-000001-MS-F40-V2.pdf");
    const pdf = x.ok ? Buffer.from(x.value.bytes).toString("latin1") : "";
    expect(pdf).toContain(textoPdf("MS-F40-V2"));
    expect(pdf).not.toContain(textoPdf("SGIF-FOR-MTTO-40"));
  });

  it("las fotos WebP (las que sube el navegador) salen en el PDF pasadas a JPEG", async () => {
    const webp = new Uint8Array(
      await sharp({
        create: { width: 40, height: 30, channels: 3, background: "#c33" },
      })
        .webp()
        .toBuffer(),
    );
    const { r } = repos({ detalle: { ...aprobada, firmas: [] } });
    r.lector.archivos = async (rutas) => new Map(rutas.map((x) => [x, webp]));
    const x = await exportarF40(actor("GERENTE"), UUID, r);
    const pdf = x.ok ? Buffer.from(x.value.bytes).toString("latin1") : "";
    // Foto + logo, ambos WebP pasados a JPEG.
    expect(pdf.match(/\/Subtype \/Image/g)?.length).toBe(2);
    expect(pdf).toContain("/DCTDecode");
  });

  it("abierta no tiene PDF; sin la firma en el almacenamiento sale el aviso", async () => {
    const abiertaF40 = { ...aprobada, estado: "ABIERTA" as const };
    const a = await exportarF40(
      actor("GERENTE"),
      UUID,
      repos({ detalle: abiertaF40 }).r,
    );
    expect(a.ok || a.error.message).toBe("abierta");
    const x = await exportarF40(
      actor("GERENTE"),
      UUID,
      repos({ detalle: aprobada }).r,
    );
    const pdf = x.ok ? Buffer.from(x.value.bytes).toString("latin1") : "";
    expect(pdf).toContain(textoPdf("(firma no disponible)"));
    expect(pdf).not.toContain("/Subtype /Image");
  });
});

describe("lista: búsqueda, chips, tira y resumen", () => {
  const filas = [
    intervencion({
      codigo: "RP-1",
      motivoCodigo: "MCI",
      sistema: "Hidráulico",
      inicio: "2026-11-17T08:00",
      duracionHoras: 2,
    }),
    intervencion({
      codigo: "RP-2",
      motivoCodigo: "PM1",
      esPlanificado: true,
      inicio: "2026-11-17T12:00",
      duracionHoras: 4,
    }),
    intervencion({
      codigo: "RP-3",
      motivoCodigo: "MCI",
      estado: "ABIERTA",
      fin: null,
      duracionHoras: null,
      inicio: "2026-11-18T09:00",
    }),
  ];
  it("filtra por motivo y busca sin tildes ni mayúsculas en varios campos", () => {
    expect(filtrar(filas, { motivo: "MCI" }).map((p) => p.codigo)).toEqual([
      "RP-1",
      "RP-3",
    ]);
    expect(filtrar(filas, { q: "HIDRAULICO" }).map((p) => p.codigo)).toEqual([
      "RP-1",
    ]);
    expect(filtrar(filas, { q: "pérez" }).length).toBe(3);
  });
  it("resumen: solo cerradas, horas, % planificadas y horas por motivo", () => {
    expect(resumen(filas)).toEqual({
      cantidad: 2,
      horas: 6,
      planificadas: 50,
      porMotivo: [
        { motivo: "PM1", horas: 4 },
        { motivo: "MCI", horas: 2 },
      ],
    });
    expect(resumen([]).planificadas).toBe(0);
  });
  it("tira de 7 días y salto al último día con registros", () => {
    expect(tiraSemana(filas, "2026-11-19")).toEqual([
      { dia: "2026-11-13", n: 0 },
      { dia: "2026-11-14", n: 0 },
      { dia: "2026-11-15", n: 0 },
      { dia: "2026-11-16", n: 0 },
      { dia: "2026-11-17", n: 2 },
      { dia: "2026-11-18", n: 1 },
      { dia: "2026-11-19", n: 0 },
    ]);
    expect(diaPorDefecto(filas, "2026-11-19")).toBe("2026-11-19");
    expect(diaPorDefecto(filas, "2026-11-17")).toBe("2026-11-17");
    expect(diaPorDefecto([], "2026-11-19")).toBe("2026-11-19");
  });
});

describe("cierre de OT con reporte completo", () => {
  const base = {
    backlogId: UUID,
    inicio: "2026-11-19T08:00",
    horometroInicio: "100",
    responsableId: UUID,
    responsableExterno: "",
    fin: "2026-11-19T10:00",
    horometroFin: "102",
    horasReales: "2",
    tipoParada: "NO_PLANIFICADA",
    motivoId: UUID,
    motivoOtro: "",
    turno: "DIA",
    lugar: "Taller",
    frente: "Frente Norte",
    areaParada: "MANTENIMIENTO",
    areaParadaOtro: "",
    areaDemora: "OTROS",
    areaDemoraOtro: "Logística E2E",
    supervisorId: UUID,
    sistemas: [UUID],
    sistemaOtro: "",
    tareas: [{ descripcion: "Cambio" }],
    materiales: [],
    observaciones: "",
    engrase: null,
    fotosMeta: [],
    clave: UUID,
    componente: "",
    modoFalla: "",
    causas: [],
    causaOtra: "",
    accion: "",
    estadoFinal: "OPERATIVO",
    proxHorometro: "",
    proxTipo: "",
    pendientes: [],
    generarBacklogs: "on",
  };
  it("en MCI exige síntoma y causa raíz; con ellos pasa", async () => {
    const sin = {
      ...cerrarOtSchema.parse({ ...base, sintoma: "" }),
      motivoId: "m-mci",
    };
    const a = await cerrarOtConReporte(
      actor("TECNICO"),
      sin,
      [],
      repos().r,
      AHORA,
    );
    expect(a.ok || a.error.message).toBe("analisis_obligatorio");
    const con = {
      ...cerrarOtSchema.parse({
        ...base,
        sintoma: "Fuga",
        causas: ["Desgaste"],
      }),
      motivoId: "m-mci",
    };
    expect(
      (await cerrarOtConReporte(actor("TECNICO"), con, [], repos().r, AHORA))
        .ok,
    ).toBe(true);
    expect(con.generarBacklogs).toBe(true);
  });
});

describe("Excel con el formato de Google Forms", () => {
  it("hoja 'Respuestas de formulario 1' con las columnas del documento; las abiertas no entran", () => {
    const hojas = hojasMensual("2026-11", [
      intervencion({
        tipoParada: "NO_PLANIFICADA",
        sistema: "Motor",
        frente: "Lomadas 4",
        lugar: "Campo",
        horasReales: 1.5,
        nFotos: 2,
        observaciones: "Ok",
      }),
      intervencion({ codigo: "RP-9", estado: "ABIERTA", fin: null }),
    ]);
    const f = hojas[0];
    expect(f.nombre).toBe("Respuestas de formulario 1");
    expect(f.filas[0]).toEqual([
      "Marca temporal",
      "FLOTA",
      "CÓDIGO",
      "TIPO DE PARADA",
      "MOTIVO DE PARADA",
      "SISTEMA / COMPONENTE",
      "DESCRIPCIÓN DE LA TAREA",
      "RESPONSABLE",
      "FRENTE DE TRABAJO",
      "HORÓMETRO DE PARADA",
      "HORÓMETRO DE SALIDA",
      "FECHA Y HORA DE PARADA (día/mes/año Hora: min)",
      "FECHA Y HORA DE SALIDA (día/mes/año Hora: min)",
      "TIEMPO REAL DE LA INTERVENCIÓN (H)",
      "RESPONSABLE DE LA DEMORA",
      "RESPONSABLE DE LA PARADA",
      "LUGAR DE INTERVENCIÓN",
      "OBSERVACIONES",
      "EVIDENCIA FOTOGRÁFICA",
    ]);
    expect(f.filas.length).toBe(2);
    expect(f.filas[1]).toEqual([
      new Date("2026-11-19T10:05Z"),
      "Camión",
      "EQ-1",
      "NO PLANIFICADA",
      "MCI",
      "Motor",
      "=SUMA(A1) cambio de manguera",
      "Taller (Pérez) & Hijos",
      "Lomadas 4",
      100,
      102,
      new Date("2026-11-19T08:00Z"),
      new Date("2026-11-19T10:00Z"),
      1.5,
      null,
      "Mantenimiento",
      "Campo",
      "Ok",
      "(2 foto(s) en la app)",
    ]);
  });

  it("el Excel exportado se abre con fechas reales, filas grises y se vuelve a importar", async () => {
    const bytes = crearXlsx(
      hojasMensual("2026-11", [
        intervencion({
          descripcion: "Cambio de filtro",
          areaParada: "MANTENIMIENTO",
          areaDemora: "MANTENIMIENTO",
        }),
      ]),
    );
    const xml = new TextDecoder().decode(
      unzipSync(bytes)["xl/worksheets/sheet1.xml"],
    );
    expect(xml).toContain('state="frozen"');
    expect(xml).toMatch(/<c r="A2" s="6">/); // primera fila de datos: fecha sobre gris, como el modelo
    const leida = await readSheet(Buffer.from(bytes), 1);
    expect(leida[1][0]).toEqual(new Date("2026-11-19T10:05Z"));
    const r = prepararImportacion(leida, 10);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.validas).toHaveLength(1);
    expect(r.validas[0]).toMatchObject({
      equipo: "EQ-1",
      inicio: "2026-11-19T08:00",
      fin: "2026-11-19T10:00",
      descripcion: "Cambio de filtro",
    });
  });
});

describe("importar el Excel de Google Forms", () => {
  const enc = [
    "Marca temporal",
    "Flota",
    "Código",
    "Tipo de parada",
    "Motivo de parada",
    "Sistema",
    "Descripción",
    "Responsable",
    "Frente",
    "Horómetro de parada",
    "Horómetro de salida",
    "Fecha y hora de parada",
    "Fecha y hora de salida",
    "Tiempo real",
    "Responsable de la demora",
    "Responsable de la parada",
    "Lugar",
    "Observaciones",
  ];
  const fila = (motivo: string, obs: string) => [
    "2026-11-19 10:05",
    "Camión",
    "EQ-1",
    "NO PLANIFICADA",
    motivo,
    "Motor",
    "Cambio de filtro",
    "Tito",
    "Lomadas 4",
    100,
    102,
    "19/11/2026 08:00",
    "19/11/2026 10:00",
    2,
    "MANTENIMIENTO",
    "MANTENIMIENTO",
    "CAMPO",
    obs,
  ];
  it("sin columna de ID: lo arma del contenido (mismo archivo, mismo ID); mapea motivos y responsables", () => {
    const r = prepararImportacion(
      [
        enc,
        fila("MP1", "Revisar sello"),
        fila("LUBRICACIÓN", "Materiales: grasa"),
      ],
      10,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.validas.map((v) => v.motivo)).toEqual(["PM1", "ENGRASE"]);
    expect(r.validas[0].areaParada).toBe("MANTENIMIENTO");
    expect(r.validas[0].idImportacion).toMatch(/^GF-[0-9a-f]{8}$/);
    const otra = prepararImportacion([enc, fila("MP1", "Revisar sello")], 10);
    expect(otra.ok && otra.validas[0].idImportacion).toBe(
      r.validas[0].idImportacion,
    );
    expect(r.validas[0].idImportacion).not.toBe(r.validas[1].idImportacion);
  });
});

describe("plantilla de importación de intervenciones", () => {
  it("sus encabezados se leen tal cual al importar", () => {
    const r = prepararImportacion(
      [
        COLUMNAS_PLANTILLA.map(([c]) => c),
        [
          "X-1",
          "EX-01",
          "MCI",
          "2026-11-19 08:30",
          "2026-11-19 10:00",
          100,
          101.5,
          "Cambio de filtro",
          "Ana Pérez",
          "Logística",
          "Mantenimiento",
        ],
      ],
      1000,
    );
    expect(r).toMatchObject({
      ok: true,
      errores: [],
      validas: [
        {
          idImportacion: "X-1",
          equipo: "EX-01",
          areaDemora: "Logística",
          areaParada: "Mantenimiento",
        },
      ],
    });
  });
});

describe("lista de intervenciones (GET y página)", () => {
  const HOY = "2026-11-19";
  const anio = [
    intervencion({
      id: "a",
      codigo: "ST-1",
      inicio: "2026-11-19T08:00",
      motivoCodigo: "PM1",
      duracionHoras: 2,
    }),
    intervencion({
      id: "b",
      codigo: "ST-2",
      inicio: "2026-11-19T09:00",
      duracionHoras: 1.5,
    }),
    intervencion({
      id: "c",
      codigo: "ST-3",
      inicio: "2026-11-02T09:00",
      vbEstado: "PENDIENTE",
      supervisorId: "u-SUPERVISOR",
    }),
    intervencion({
      id: "d",
      codigo: "ST-4",
      inicio: "2026-11-03T09:00",
      vbEstado: "OBSERVADO",
      creadoPor: "u-TECNICO",
    }),
    intervencion({
      id: "e",
      codigo: "ST-5",
      inicio: "2026-11-19T11:00",
      estado: "ABIERTA",
      fin: null,
      duracionHoras: null,
    }),
    // Como las devuelve la base: ordenadas por inicio.
  ].sort((x, y) => x.inicio.localeCompare(y.inicio));
  const pedidos: unknown[] = [];
  const lector = {
    reporte: async (f: unknown) => (pedidos.push(f), anio),
  } as unknown as ReposIntervenciones["lector"];
  const consulta = (p: Record<string, string> = {}) =>
    leerConsultaIntervenciones(p);

  it("consulta: lo raro cae en su valor por defecto y la URL solo lleva lo que cambia", () => {
    const c = consulta({
      vista: "x",
      modo: "año",
      fecha: "2026-13-40",
      motivo: "DROP",
      q: "a;--b",
      pagina: "-3",
      tabla: "2",
    });
    expect(c).toEqual({ vista: "registro", modo: "dia", q: "a--b", pagina: 1 });
    expect(consultaIntervencionesAParams(c)).toEqual({ q: "a--b" });
    expect(
      consultaIntervencionesAParams(
        consulta({ modo: "mes", mes: "2026-10", tabla: "1" }),
      ),
    ).toEqual({
      modo: "mes",
      mes: "2026-10",
      tabla: "1",
    });
  });

  it("registro del día: cerradas del día, abiertas aparte, tira y resumen del mes; un solo viaje", async () => {
    pedidos.length = 0;
    const r = await listarIntervenciones(
      actor("PLANIFICADOR"),
      consulta(),
      { lector },
      HOY,
    );
    if (!r.ok || r.value.vista !== "registro")
      throw new Error("esperaba registro");
    expect(pedidos).toHaveLength(1);
    expect(r.value.fecha).toBe(HOY);
    expect(r.value.filas.map((p) => p.codigo)).toEqual(["ST-1", "ST-2"]);
    expect(r.value.horas).toBe(3.5);
    expect(r.value.abiertas.map((p) => p.codigo)).toEqual(["ST-5"]);
    expect(r.value.tira.at(-1)).toEqual({ dia: HOY, n: 3 });
    expect(r.value.resumen).toMatchObject({ mes: "2026-11", cantidad: 4 });
  });

  it("mes: más reciente primero, filtrado por motivo y paginado", async () => {
    const r = await listarIntervenciones(
      actor("PLANIFICADOR"),
      consulta({ modo: "mes", motivo: "MCI", pagina: "9" }),
      { lector },
      HOY,
    );
    if (!r.ok || r.value.vista !== "registro")
      throw new Error("esperaba registro");
    expect(r.value.filas.map((p) => p.codigo)).toEqual([
      "ST-2",
      "ST-4",
      "ST-3",
    ]);
    expect(r.value.pagina).toBe(1);
  });

  it("Por validar marca lo que el usuario puede validar; el supervisor no tiene Observados", async () => {
    const v = await listarIntervenciones(
      actor("SUPERVISOR"),
      consulta({ vista: "validar" }),
      { lector },
      HOY,
    );
    expect(v.ok && v.value).toMatchObject({ vista: "validar", mias: 1 });
    const o = await listarIntervenciones(
      actor("SUPERVISOR"),
      consulta({ vista: "observados" }),
      { lector },
      HOY,
    );
    expect(o.ok && o.value.vista).toBe("registro");
    const t = await listarIntervenciones(
      actor("TECNICO"),
      consulta({ vista: "observados" }),
      { lector },
      HOY,
    );
    expect(
      t.ok &&
        t.value.vista === "observados" &&
        t.value.filas.map((p) => [p.codigo, p.corrige]),
    ).toEqual([["ST-4", true]]);
  });

  it("sin permiso no devuelve datos aunque la lectura ya salió", async () => {
    const r = await listarIntervenciones(null, consulta(), { lector }, HOY);
    expect(!r.ok && r.error.code).toBe("UNAUTHENTICATED");
  });
});
