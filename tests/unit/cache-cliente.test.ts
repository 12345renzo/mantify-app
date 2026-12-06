import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Actor } from "@/shared/kernel/actor";
import { DomainError } from "@/shared/kernel/errors";
import { err, ok, valor } from "@/shared/kernel/result";

vi.mock("server-only", () => ({}));

const A = "0190a1b2-0000-7000-8000-00000000000a";
const ID = "0190a1b2-0000-7000-8000-0000000000e1";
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

// Sesión y repositorios falsos para los GET (la lectura "devuelve" datos aunque no haya permiso:
// así se prueba que el GET no los deja salir).
const sesion = { actor: null as Actor | null };
const FILAS = [{ id: ID, codigo: "SECRETO-01" }];
const PAGINA = { filas: FILAS, total: 1, pagina: 1, categorias: [] };
let pedida: unknown = null;
let fichaDb: unknown = { equipo: { id: ID, codigo: "SECRETO-01" } };
vi.mock("@/modules/acceso/infrastructure/sesion", () => ({
  obtenerActor: async () => sesion.actor,
}));
vi.mock("@/modules/equipos/infrastructure", () => ({
  reposEquipos: async () => ({
    lector: {
      listar: async () => FILAS,
      pagina: async (c: unknown) => {
        pedida = c;
        return PAGINA;
      },
      obtener: async () => (fichaDb as { equipo: unknown } | null)?.equipo ?? null,
      lecturas: async () => [],
    },
  }),
}));
vi.mock("@/modules/catalogos/infrastructure", () => ({
  reposCatalogos: async () => ({
    catalogos: {
      listar: async () => [{ id: "c1", activo: true, valores: { nombre: "Cargador" } }],
    },
  }),
}));

const { equiposCache } = await import("@/modules/equipos/ui/equipos-cache");
const { leerConsultaEquipos } = await import("@/modules/equipos/application/esquemas");
const { leerJson, ErrorHttp } = await import("@/shared/query/leer-json");
const { responderJson } = await import("@/app/api/responder");
const lista = await import("@/app/api/equipos/route");
const ficha = await import("@/app/api/equipos/[id]/route");
const opciones = await import("@/app/api/equipos/opciones/route");

const ctx = (id: string) => ({ params: Promise.resolve({ id }) }) as never;

describe("equiposCache", () => {
  it("todas las llaves cuelgan de ['equipos'] (una invalidación las refresca todas) y no se pisan", () => {
    const base = leerConsultaEquipos({});
    const llaves = [equiposCache.lista(base), equiposCache.ficha(ID), equiposCache.opciones()].map(
      (o) => o.queryKey,
    );
    for (const k of llaves) expect(k.slice(0, 1)).toEqual([...equiposCache.todo]);
    expect(new Set(llaves.map((k) => JSON.stringify(k))).size).toBe(3);
    expect(equiposCache.ficha("a").queryKey).not.toEqual(equiposCache.ficha("b").queryKey);
    // Cada consulta (filtros, orden, página) es su propia llave.
    expect(equiposCache.lista({ ...base, pagina: 2 }).queryKey).not.toEqual(
      equiposCache.lista(base).queryKey,
    );
  });
});

describe("responderJson", () => {
  it("con permiso: 200, datos y sin caché", async () => {
    const r = responderJson(ok([1, 2]));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual([1, 2]);
    expect(r.headers.get("Cache-Control")).toBe("private, no-store");
  });
  it.each([
    ["UNAUTHENTICATED", 401],
    ["FORBIDDEN", 403],
    ["NOT_FOUND", 404],
    ["CONFLICT", 500],
  ] as const)("%s → %i sin cuerpo", async (code, estado) => {
    const r = responderJson(err(new DomainError(code as never, "x")));
    expect(r.status).toBe(estado);
    expect(await r.text()).toBe("");
    expect(r.headers.get("Cache-Control")).toBe("private, no-store");
  });
});

describe("GET de Equipos", () => {
  beforeEach(() => {
    sesion.actor = actor("PLANIFICADOR");
    fichaDb = { equipo: { id: ID, codigo: "SECRETO-01" } };
  });

  it("lista: con acceso devuelve solo la página pedida, con la consulta ya validada", async () => {
    const r = await lista.GET(
      new Request("http://x/api/equipos?vista=todos&pagina=3&orden=horometro&dir=desc&q=a,b)&estado=NADA"),
    );
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual(PAGINA);
    expect(pedida).toEqual({
      vista: "todos",
      q: "ab",
      pagina: 3,
      orden: "horometro",
      dir: "desc",
      estado: undefined,
      categoria: undefined,
    });
  });

  it.each([
    ["sin sesión", null, 401],
    ["sesión revocada", actor("PLANIFICADOR", { habilitado: false, motivo: "SESION_REVOCADA" }), 401],
    ["superadmin (sin empresa)", actor("SUPERADMIN"), 403],
  ])("lista: %s → %i y ningún dato", async (_, a, estado) => {
    sesion.actor = a;
    const r = await lista.GET(new Request("http://x/api/equipos"));
    expect(r.status).toBe(estado);
    expect(await r.text()).not.toContain("SECRETO");
  });

  it("ficha: id inválido u otro equipo (RLS → null) = 404", async () => {
    expect((await ficha.GET(new Request("http://x"), ctx("no-uuid"))).status).toBe(404);
    fichaDb = null;
    expect((await ficha.GET(new Request("http://x"), ctx(ID))).status).toBe(404);
  });

  it("ficha: sin sesión → 401 sin datos", async () => {
    sesion.actor = null;
    const r = await ficha.GET(new Request("http://x"), ctx(ID));
    expect(r.status).toBe(401);
    expect(await r.text()).toBe("");
  });

  it("opciones: solo quien crea o edita la flota", async () => {
    const r = await opciones.GET();
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({
      categorias: [{ id: "c1", nombre: "Cargador", activo: true }],
      ubicaciones: [{ id: "c1", nombre: "Cargador", activo: true }],
    });
    for (const rol of ["TECNICO", "SUPERVISOR", "GERENTE"]) {
      sesion.actor = actor(rol);
      const x = await opciones.GET();
      expect(x.status).toBe(403);
      expect(await x.text()).toBe("");
    }
  });
});

describe("leerJson", () => {
  const original = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = original;
    vi.unstubAllGlobals();
  });
  const responder = (estado: number, cuerpo?: unknown) => {
    globalThis.fetch = vi.fn(async () =>
      cuerpo === undefined ? new Response(null, { status: estado }) : Response.json(cuerpo, { status: estado }),
    ) as typeof fetch;
  };

  it("devuelve el JSON y pide sin caché", async () => {
    responder(200, [1]);
    expect(await leerJson("/api/x")).toEqual([1]);
    expect(globalThis.fetch).toHaveBeenCalledWith("/api/x", { cache: "no-store" });
  });

  it("un 403/404/500 lanza ErrorHttp con el estado", async () => {
    for (const estado of [403, 404, 500]) {
      responder(estado);
      await expect(leerJson("/api/x")).rejects.toMatchObject({ estado });
    }
    responder(403);
    await expect(leerJson("/api/x")).rejects.toBeInstanceOf(ErrorHttp);
  });

  it("un 401 manda al login con recarga completa", async () => {
    const assign = vi.fn();
    vi.stubGlobal("window", { location: { origin: "http://app", assign } });
    responder(401);
    await expect(leerJson("/api/x")).rejects.toMatchObject({ estado: 401 });
    expect(assign).toHaveBeenCalledWith("http://app/login");
  });
});

describe("valor", () => {
  it("devuelve el valor o lanza el error del Result", () => {
    expect(valor(ok(3))).toBe(3);
    const e = new DomainError("FORBIDDEN", "no");
    expect(() => valor(err(e))).toThrow(e);
  });
});
