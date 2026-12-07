import { describe, expect, it, vi } from "vitest";
import { leerConPermiso } from "@/modules/identidad/application/acceso";
import {
  listarEmpresas,
  listarEmpresasPagina,
  obtenerEmpresa,
} from "@/modules/plataforma/application/consultas";
import {
  consultaEmpresasAParams,
  leerConsultaEmpresas,
} from "@/modules/plataforma/application/esquemas";
import {
  listarCuentas,
  listarPersonas,
  verResumenPersonal,
  type LectorIdentidad,
} from "@/modules/identidad/application/consultas";
import {
  cuentasAParams,
  leerConsultaCuentas,
  leerConsultaPersonas,
  personasAParams,
} from "@/modules/identidad/application/esquemas";
import type { Actor } from "@/shared/kernel/actor";

const A = "0190a1b2-0000-7000-8000-00000000000a";
const B = "0190a1b2-0000-7000-8000-00000000000b";
const actor = (rol: string, extra: Partial<Actor> = {}): Actor => ({
  id: `u-${rol}`,
  email: `${rol.toLowerCase()}@a.pe`,
  rol,
  empresaId: rol === "SUPERADMIN" ? null : A,
  personaId: rol === "SUPERADMIN" ? null : `p-${rol}`,
  habilitado: true,
  motivo: null,
  debeCambiarClave: false,
  ...extra,
});

// Las lecturas salen a la vez que el acceso: si el acceso falla, el dato nunca se devuelve.
describe("leerConPermiso", () => {
  it("devuelve los datos, el actor y su empresa si el permiso pasa", async () => {
    const r = await leerConPermiso(Promise.resolve(actor("PLANIFICADOR")), "leer", "flota", Promise.resolve([1]));
    expect(r.ok && r.value).toEqual({ actor: actor("PLANIFICADOR"), empresaId: A, datos: [1] });
  });

  it.each([
    ["sin sesión", null, "UNAUTHENTICATED"],
    ["sesión revocada", actor("PLANIFICADOR", { habilitado: false, motivo: "SESION_REVOCADA" }), "UNAUTHENTICATED"],
    ["empresa vencida", actor("PLANIFICADOR", { habilitado: false, motivo: "EMPRESA_INACTIVA" }), "UNAUTHENTICATED"],
    ["rol sin permiso", actor("TECNICO"), "FORBIDDEN"],
    ["superadmin sin empresa", actor("SUPERADMIN"), "FORBIDDEN"],
  ])("%s: no devuelve datos", async (_, a, codigo) => {
    const r = await leerConPermiso(Promise.resolve(a), "crear", "flota", Promise.resolve(["secreto"]));
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error.code).toBe(codigo);
    expect(JSON.stringify(r)).not.toContain("secreto");
  });

  it("si el permiso falla, el error de la lectura no queda sin atender", async () => {
    const sinAtender = vi.fn();
    process.on("unhandledRejection", sinAtender);
    const r = await leerConPermiso(null, "leer", "flota", Promise.reject(new Error("RLS")));
    await new Promise((ok) => setTimeout(ok, 0));
    process.off("unhandledRejection", sinAtender);
    expect(r.ok).toBe(false);
    expect(sinAtender).not.toHaveBeenCalled();
  });

  it("si el permiso pasa, el error de la lectura se propaga", async () => {
    await expect(
      leerConPermiso(actor("PLANIFICADOR"), "leer", "flota", Promise.reject(new Error("RLS"))),
    ).rejects.toThrow("RLS");
  });
});

describe("Personal en paralelo (resumen y tablas)", () => {
  const lector = () => {
    const pedidas: (string | null)[] = [];
    const l = {
      resumen: async (id: string | null) => {
        pedidas.push(id);
        return { empresa: { id: id ?? A } } as never;
      },
      cuentasPagina: async (id: string | null) => {
        pedidas.push(id);
        return { filas: [{ id: "SECRETO" }], total: 1, pagina: 1 } as never;
      },
      personasPagina: async (id: string | null) => {
        pedidas.push(id);
        return { filas: [], total: 0, pagina: 1 } as never;
      },
    } as unknown as LectorIdentidad;
    return { l, pedidas };
  };
  const kc = leerConsultaCuentas({});
  const kp = leerConsultaPersonas({});

  it("el planificador lee la suya por RLS en el mismo viaje que el acceso", async () => {
    const { l, pedidas } = lector();
    expect((await verResumenPersonal(Promise.resolve(actor("PLANIFICADOR")), null, l)).ok).toBe(true);
    expect((await listarCuentas(actor("PLANIFICADOR"), null, kc, l)).ok).toBe(true);
    expect((await listarPersonas(actor("GERENTE"), null, kp, l)).ok).toBe(true);
    expect(pedidas).toEqual([null, null, null]);
  });

  it("si un planificador pide otra empresa, se ignora y lee la suya", async () => {
    const { l, pedidas } = lector();
    const r = await verResumenPersonal(actor("PLANIFICADOR"), B, l);
    expect(r.ok && (r.value as { empresa: { id: string } }).empresa.id).toBe(A);
    expect(pedidas).toEqual([B, A]);
  });

  it("el superadmin lee la empresa que pide", async () => {
    const { l, pedidas } = lector();
    expect((await listarCuentas(actor("SUPERADMIN"), B, kc, l)).ok).toBe(true);
    expect(pedidas).toEqual([B]);
  });

  it("técnico o sin sesión: ningún dato", async () => {
    const { l } = lector();
    const t = await listarCuentas(actor("TECNICO"), null, kc, l);
    expect(!t.ok && t.error.code).toBe("FORBIDDEN");
    const s = await listarPersonas(null, null, kp, l);
    expect(!s.ok && s.error.code).toBe("UNAUTHENTICATED");
  });

  it("consultas con prefijo: no se pisan, valores raros → por defecto, ida y vuelta por la URL", () => {
    const url = { cq: "ana@x", crol: "TECNICO", cpagina: "2", pestado: "baja", porden: "apellidos", pdir: "desc", c: "x" };
    const c = leerConsultaCuentas(url);
    const p = leerConsultaPersonas(url);
    expect(c).toMatchObject({ q: "ana@x", rol: "TECNICO", pagina: 2, estado: "todas" });
    expect(p).toMatchObject({ estado: "baja", orden: "apellidos", dir: "desc", pagina: 1 });
    expect(leerConsultaCuentas(cuentasAParams(c))).toEqual(c);
    expect(leerConsultaPersonas(personasAParams(p))).toEqual(p);
    expect(cuentasAParams(kc)).toEqual({});
    expect(leerConsultaCuentas({ crol: "SUPERADMIN", corden: "id", cestado: "x" })).toEqual(kc);
    expect(leerConsultaPersonas({ pcargo: "no-uuid" }).cargo).toBeUndefined();
  });
});

describe("Empresas: lectura ‖ acceso de superadmin", () => {
  const lector = {
    listarEmpresas: async () => [{ id: "SECRETO" }],
    obtenerEmpresa: async () => ({ id: "SECRETO" }),
    listarPlanes: async () => [],
    empresasPagina: async () => ({ filas: [{ id: "SECRETO" }], total: 1, pagina: 1 }),
  } as never;

  it("no superadmin o sin sesión: ningún dato", async () => {
    for (const a of [actor("PLANIFICADOR"), null]) {
      const l = await listarEmpresas(Promise.resolve(a), lector);
      const o = await obtenerEmpresa(a, B, lector);
      expect(l.ok || o.ok).toBe(false);
      expect(JSON.stringify([l, o])).not.toContain("SECRETO");
    }
  });

  it("lista paginada: no superadmin no recibe filas; superadmin recibe página + planes", async () => {
    const k = leerConsultaEmpresas({});
    const no = await listarEmpresasPagina(actor("GERENTE"), k, lector);
    expect(!no.ok && no.error.code).toBe("FORBIDDEN");
    expect(JSON.stringify(no)).not.toContain("SECRETO");
    const si = await listarEmpresasPagina(actor("SUPERADMIN"), k, lector);
    expect(si.ok && si.value).toMatchObject({ total: 1, planes: [] });
  });

  it("consulta de empresas: raros → por defecto, ida y vuelta por la URL", () => {
    expect(leerConsultaEmpresas({ estado: "x", plan: "1", orden: "ruc", pagina: "0" })).toEqual(
      leerConsultaEmpresas({}),
    );
    const k = leerConsultaEmpresas({ q: "20123,)", estado: "VENCIDA", orden: "vence", dir: "desc", pagina: "2" });
    expect(k.q).toBe("20123");
    expect(leerConsultaEmpresas(consultaEmpresasAParams(k))).toEqual(k);
    expect(consultaEmpresasAParams(leerConsultaEmpresas({}))).toEqual({});
  });

  it("superadmin: lee", async () => {
    expect((await listarEmpresas(actor("SUPERADMIN"), lector)).ok).toBe(true);
  });
});
