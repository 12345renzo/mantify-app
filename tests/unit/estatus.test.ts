import { describe, expect, it } from "vitest";
import {
  cambiarEstado,
  faltantes,
  leerHoras,
  sugerencia,
  type Captura,
} from "@/modules/estatus/domain/estados";
import { diferencias, validarCierre, type FotoEquipo } from "@/modules/estatus/domain/cierre";
import { porcentaje, resumir } from "@/modules/estatus/domain/indicadores";
import { puede } from "@/modules/identidad/domain/permisos";

const c = (estado: Captura["estado"], horas: number | null, motivo = ""): Captura => ({
  estado,
  horas,
  motivo,
});

describe("cambiarEstado (tabla 1.4)", () => {
  it("disponible → parado: horas vacías, motivo se conserva", () => {
    expect(cambiarEstado(c("OPERATIVO", 0, "nota"), "INOPERATIVO")).toEqual(c("INOPERATIVO", null, "nota"));
    expect(cambiarEstado(c("STAND_BY", 0), "CON_PARO")).toEqual(c("CON_PARO", null));
  });
  it("entre parados: se conservan horas y motivo", () => {
    expect(cambiarEstado(c("INOPERATIVO", 4, "Motor"), "CON_PARO")).toEqual(c("CON_PARO", 4, "Motor"));
  });
  it("parado → disponible: 0 h y motivo borrado", () => {
    expect(cambiarEstado(c("CON_PARO", 4, "Motor"), "OPERATIVO")).toEqual(c("OPERATIVO", 0, ""));
  });
  it("entre disponibles: 0 h, motivo se conserva", () => {
    expect(cambiarEstado(c("OPERATIVO", 0, "nota"), "STAND_BY")).toEqual(c("STAND_BY", 0, "nota"));
  });
  it("mismo estado: no cambia nada", () => {
    const a = c("INOPERATIVO", 3, "x");
    expect(cambiarEstado(a, "INOPERATIVO")).toBe(a);
  });
});

describe("leerHoras", () => {
  it("acepta coma decimal y redondea a 2", () => {
    expect(leerHoras("3,456")).toBe(3.46);
    expect(leerHoras(" 2.5 ")).toBe(2.5);
    expect(leerHoras("0")).toBe(0);
  });
  it("vacío es null; negativo o texto es inválido", () => {
    expect(leerHoras("")).toBeNull();
    expect(leerHoras("-1")).toBeUndefined();
    expect(leerHoras("abc")).toBeUndefined();
    expect(leerHoras("1e3")).toBeUndefined();
  });
});

describe("faltantes", () => {
  it("parado sin motivo ni horas", () => {
    expect(faltantes(c("INOPERATIVO", null, " "))).toEqual(["Falta el motivo", "Faltan las horas inoperativas"]);
  });
  it("parado completo", () => {
    expect(faltantes(c("CON_PARO", 0, "Llantas"))).toEqual([]);
  });
  it("disponible con horas", () => {
    expect(faltantes(c("OPERATIVO", 2))).toEqual(["Un equipo OPERATIVO debe tener 0 horas inoperativas"]);
    expect(faltantes(c("STAND_BY", 0))).toEqual([]);
  });
});

describe("sugerencia", () => {
  it("Stand by y Taller…", () => {
    expect(sugerencia("Stand by")).toBe("STAND_BY");
    expect(sugerencia("STAND-BY")).toBe("STAND_BY");
    expect(sugerencia("Taller central")).toBe("INOPERATIVO");
    expect(sugerencia("Frente Norte")).toBeNull();
    expect(sugerencia(null)).toBeNull();
  });
});

describe("resumir", () => {
  it("cuenta por estado, disponibilidad con 1 decimal y horas solo de parados", () => {
    const r = resumir([
      c("OPERATIVO", 0),
      c("STAND_BY", 0),
      c("INOPERATIVO", 2.5),
      c("CON_PARO", null),
      c("OPERATIVO", 0),
      c("OPERATIVO", 0),
    ]);
    expect(r).toEqual({
      total: 6,
      operativos: 3,
      standBy: 1,
      inoperativos: 1,
      conParo: 1,
      horas: 2.5,
      disponibilidad: 66.7,
    });
  });
  it("sin equipos: 0 %", () => {
    expect(resumir([]).disponibilidad).toBe(0);
    expect(porcentaje(0, 0)).toBe(0);
  });
});

describe("permisos de estatus", () => {
  it("capturan técnico, supervisor y planificador; el gerente solo lee", () => {
    for (const rol of ["TECNICO", "SUPERVISOR", "PLANIFICADOR"]) {
      expect(puede(rol, "editar", "estatus")).toBe(true);
    }
    expect(puede("GERENTE", "leer", "estatus")).toBe(true);
    expect(puede("GERENTE", "editar", "estatus")).toBe(false);
  });
  it("eliminar borrador: solo el planificador", () => {
    expect(puede("PLANIFICADOR", "dar_baja", "estatus")).toBe(true);
    expect(puede("SUPERVISOR", "dar_baja", "estatus")).toBe(false);
    expect(puede("TECNICO", "dar_baja", "estatus")).toBe(false);
  });
  it("cerrar y reabrir: supervisor y planificador", () => {
    expect(puede("SUPERVISOR", "editar", "estatus_cierre")).toBe(true);
    expect(puede("PLANIFICADOR", "editar", "estatus_cierre")).toBe(true);
    expect(puede("TECNICO", "editar", "estatus_cierre")).toBe(false);
    expect(puede("GERENTE", "editar", "estatus_cierre")).toBe(false);
    expect(puede("SUPERADMIN", "leer", "estatus")).toBe(false);
  });
});


describe("validarCierre", () => {
  it("sin equipos", () => {
    expect(validarCierre([])).toEqual([{ codigo: "—", problemas: ["El reporte no tiene equipos."] }]);
  });
  it("lista solo los que tienen problemas, con el mensaje de cada regla", () => {
    expect(
      validarCierre([
        { codigo: "A", estado: "OPERATIVO", horas: 0, motivo: "" },
        { codigo: "B", estado: "INOPERATIVO", horas: null, motivo: "" },
        { codigo: "C", estado: "STAND_BY", horas: 3, motivo: "" },
        { codigo: "D", estado: "ROTO", horas: 0, motivo: "" },
        { codigo: "A", estado: "OPERATIVO", horas: 0, motivo: "" },
      ]),
    ).toEqual([
      { codigo: "B", problemas: ["Falta el motivo", "Faltan las horas inoperativas"] },
      { codigo: "C", problemas: ["Un equipo STAND BY debe tener 0 horas inoperativas"] },
      { codigo: "D", problemas: ["Estado no válido"] },
      { codigo: "A", problemas: ["Código repetido en el reporte"] },
    ]);
  });
});

describe("diferencias del recierre", () => {
  const f = (id: string, estado: FotoEquipo["estado"], horas: number | null, motivo: string | null = null, ub: string | null = null): FotoEquipo => ({
    equipo_id: id, estado, horas, motivo, ubicacion_id: ub,
  });
  const cod = { a: "EX-1", b: "VOL-2", c: "CF-3", d: "TR-4" };
  it("nuevo, retirado y cambios de estado, horas, motivo y ubicación", () => {
    expect(
      diferencias(
        [f("a", "OPERATIVO", 0), f("b", "INOPERATIVO", 4, "Motor", "u1"), f("d", "OPERATIVO", 0)],
        [f("a", "OPERATIVO", 0), f("b", "CON_PARO", 6, "Llantas", "u2"), f("c", "STAND_BY", 0)],
        cod,
      ),
    ).toEqual([
      { codigo: "CF-3", tipo: "nuevo", detalle: ["Stand by"] },
      { codigo: "TR-4", tipo: "retirado", detalle: [] },
      {
        codigo: "VOL-2",
        tipo: "cambio",
        detalle: ["Inoperativo → Con paro", "horas 4 h → 6 h", "motivo «Motor» → «Llantas»", "cambió la ubicación"],
      },
    ]);
  });
  it("sin cambios: vacío", () => {
    expect(diferencias([f("a", "OPERATIVO", 0)], [f("a", "OPERATIVO", 0)], cod)).toEqual([]);
  });
});
