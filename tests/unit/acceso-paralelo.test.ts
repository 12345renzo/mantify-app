import { describe, expect, it, vi } from "vitest";
import { leerConPermiso } from "@/modules/identidad/application/acceso";
import { verPersonal, type LectorIdentidad } from "@/modules/identidad/application/consultas";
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

describe("verPersonal en paralelo", () => {
  const lector = () => {
    const pedidas: (string | null)[] = [];
    const l = {
      personal: async (id: string | null) => {
        pedidas.push(id);
        return { empresa: { id: id ?? A } } as never;
      },
    } as unknown as LectorIdentidad;
    return { l, pedidas };
  };

  it("el planificador lee la suya por RLS en el mismo viaje que el acceso", async () => {
    const { l, pedidas } = lector();
    const r = await verPersonal(Promise.resolve(actor("PLANIFICADOR")), null, l);
    expect(r.ok).toBe(true);
    expect(pedidas).toEqual([null]);
  });

  it("si un planificador pide otra empresa, se ignora y lee la suya", async () => {
    const { l, pedidas } = lector();
    const r = await verPersonal(actor("PLANIFICADOR"), B, l);
    expect(r.ok && (r.value as { empresa: { id: string } }).empresa.id).toBe(A);
    expect(pedidas).toEqual([B, A]);
  });

  it("el superadmin lee la empresa que pide", async () => {
    const { l, pedidas } = lector();
    const r = await verPersonal(actor("SUPERADMIN"), B, l);
    expect(r.ok).toBe(true);
    expect(pedidas).toEqual([B]);
  });
});
