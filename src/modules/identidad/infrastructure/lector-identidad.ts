import "server-only";
import type { Actor } from "@/shared/kernel/actor";
import { aDomainError } from "@/shared/supabase/errores";
import type { SupabaseServidor } from "@/shared/supabase/server";
import { POR_PAGINA_TABLA } from "@/shared/kernel/pagina";
import { paginaSegura } from "@/shared/supabase/pagina";
import type { LectorIdentidad } from "../application/consultas";
import { nombreCompleto } from "../domain/reglas-persona-cuenta";

// Cuenta ↔ persona (usuarios.persona_id, única): se embebe en los dos sentidos en la misma consulta.
const FK_CUENTA = "usuarios_persona_id_empresa_id_fkey";

// null: la empresa del usuario (RLS), para pedirla a la vez que el acceso.
const filtroEmpresa =
  (empresaId: string | null) => (col: "id" | "empresa_id") =>
    empresaId ? { [col]: empresaId } : {};

// Un embebido 1 a 1 puede llegar como objeto o como lista de uno, según cómo lo detecte PostgREST.
function unaFila<T>(x: T | T[] | null | undefined): T | null {
  return Array.isArray(x) ? (x[0] ?? null) : (x ?? null);
}

export function crearLectorIdentidad(db: SupabaseServidor): LectorIdentidad {
  return {
    async resumen(empresaId) {
      const de = filtroEmpresa(empresaId);
      const activos = () =>
        db
          .from("usuarios")
          .select("id", { count: "exact", head: true })
          .match(de("empresa_id"))
          .eq("estado", "ACTIVA");
      const [empresa, usados, tope, cargos, libres, sinPersona, planificador] =
        await Promise.all([
          db.from("empresas").select("id, nombre").match(de("id")).maybeSingle(),
          activos(),
          db.rpc("cupo_cuentas", { p_empresa_id: empresaId }),
          db
            .from("cargos")
            .select("id, nombre, activo")
            .match(de("empresa_id"))
            .order("nombre")
            .limit(500),
          // Activas con su cuenta (si tiene): las que no tienen son las libres.
          db
            .from("personas")
            .select(`id, nombres, apellidos, cuenta:usuarios!${FK_CUENTA}(id)`)
            .match(de("empresa_id"))
            .eq("estado", "ACTIVA")
            .order("apellidos")
            .limit(500),
          activos().is("persona_id", null),
          activos().eq("rol", "PLANIFICADOR").not("persona_id", "is", null),
        ]);
      for (const r of [empresa, usados, tope, cargos, libres, sinPersona, planificador]) {
        if (r.error) throw aDomainError(r.error);
      }
      if (!empresa.data) return null;
      return {
        empresa: { id: empresa.data.id, nombre: empresa.data.nombre },
        cupo: { usados: usados.count ?? 0, maximo: tope.data ?? null },
        cargos: cargos.data ?? [],
        personasLibres: (libres.data ?? [])
          .filter((p) => !unaFila(p.cuenta))
          .map((p) => ({ id: p.id, nombre: `${p.apellidos}, ${p.nombres}` })),
        cuentasLibres: sinPersona.count ?? 0,
        tienePlanificador: (planificador.count ?? 0) > 0,
      };
    },

    async cuentasPagina(empresaId, k) {
      const consultar = (pagina: number) => {
        let q = db
          .from("usuarios")
          .select(
            `id, correo, rol, persona_id, estado, debe_cambiar_clave, ultimo_acceso_en, persona:personas!${FK_CUENTA}(nombres, apellidos)`,
            { count: "exact" },
          )
          .match(filtroEmpresa(empresaId)("empresa_id"));
        if (k.estado !== "todas") q = q.eq("estado", k.estado === "activas" ? "ACTIVA" : "INACTIVA");
        if (k.rol) q = q.eq("rol", k.rol);
        // k.q ya viene saneada (sanearBusqueda en el schema).
        if (k.q) q = q.ilike("correo", `%${k.q}%`);
        const asc = k.dir === "asc";
        q =
          k.orden === "acceso"
            ? q.order("ultimo_acceso_en", { ascending: asc, nullsFirst: false })
            : q.order(k.orden, { ascending: asc });
        const desde = (pagina - 1) * POR_PAGINA_TABLA;
        return q.order("correo").order("id").range(desde, desde + POR_PAGINA_TABLA - 1);
      };
      const r = await paginaSegura(consultar, k.pagina);
      if (r.error) throw aDomainError(r.error);
      return {
        total: r.count ?? 0,
        pagina: r.pagina,
        filas: (r.data ?? []).map((c) => {
          const p = unaFila(c.persona);
          return {
            id: c.id,
            correo: c.correo,
            rol: c.rol,
            persona: c.persona_id && p ? { id: c.persona_id, nombre: nombreCompleto(p) } : null,
            activa: c.estado === "ACTIVA",
            debeCambiarClave: c.debe_cambiar_clave,
            ultimoAcceso: c.ultimo_acceso_en,
          };
        }),
      };
    },

    async personasPagina(empresaId, k) {
      const consultar = (pagina: number) => {
        let q = db
          .from("personas")
          .select(
            `id, nombres, apellidos, tipo_documento, numero_documento, cargo_id, cargo:cargos!personas_cargo_fkey(nombre), telefono, tipo_vinculo, estado, cuenta:usuarios!${FK_CUENTA}(id, rol)`,
            { count: "exact" },
          )
          .match(filtroEmpresa(empresaId)("empresa_id"));
        if (k.estado !== "todas") q = q.eq("estado", k.estado === "activas" ? "ACTIVA" : "BAJA");
        if (k.cargo) q = q.eq("cargo_id", k.cargo);
        if (k.q) {
          const t = `%${k.q}%`;
          q = q.or(`nombres.ilike.${t},apellidos.ilike.${t},numero_documento.ilike.${t}`);
        }
        const asc = k.dir === "asc";
        if (k.orden === "estado") q = q.order("estado", { ascending: asc });
        const desde = (pagina - 1) * POR_PAGINA_TABLA;
        return q
          .order("apellidos", { ascending: k.orden === "estado" || asc })
          .order("nombres")
          .order("id")
          .range(desde, desde + POR_PAGINA_TABLA - 1);
      };
      const r = await paginaSegura(consultar, k.pagina);
      if (r.error) throw aDomainError(r.error);
      return {
        total: r.count ?? 0,
        pagina: r.pagina,
        filas: (r.data ?? []).map((p) => {
          const cuenta = unaFila(p.cuenta);
          return {
            id: p.id,
            nombres: p.nombres,
            apellidos: p.apellidos,
            documento: p.numero_documento ? `${p.tipo_documento} ${p.numero_documento}` : null,
            tipoDocumento: p.tipo_documento,
            numeroDocumento: p.numero_documento,
            cargo: p.cargo?.nombre ?? null,
            cargoId: p.cargo_id,
            telefono: p.telefono,
            tipoVinculo: p.tipo_vinculo,
            activa: p.estado === "ACTIVA",
            cuentaId: cuenta?.id ?? null,
            rolCuenta: cuenta?.rol ?? null,
          };
        }),
      };
    },

    async miFicha(personaId, empresaId) {
      const [persona, empresa] = await Promise.all([
        personaId
          ? db
              .from("personas")
              .select("nombres, apellidos, tipo_documento, numero_documento, cargo:cargos!personas_cargo_fkey(nombre), telefono, tipo_vinculo, estado")
              .eq("id", personaId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        empresaId
          ? db
              .from("empresas")
              .select("nombre, razon_social, ruc, correo_contacto, zona_horaria, estado, codigo_registro_intervencion, planes(nombre)")
              .eq("id", empresaId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);
      if (persona.error) throw aDomainError(persona.error);
      if (empresa.error) throw aDomainError(empresa.error);
      const p = persona.data;
      const e = empresa.data;
      return {
        persona: p && {
          nombres: p.nombres,
          apellidos: p.apellidos,
          tipoDocumento: p.tipo_documento,
          numeroDocumento: p.numero_documento,
          cargo: p.cargo?.nombre ?? null,
          telefono: p.telefono,
          tipoVinculo: p.tipo_vinculo,
          activa: p.estado === "ACTIVA",
        },
        empresa: e && {
          nombre: e.nombre,
          razonSocial: e.razon_social,
          ruc: e.ruc,
          correoContacto: e.correo_contacto,
          zonaHoraria: e.zona_horaria,
          activa: e.estado === "ACTIVA",
          plan: e.planes?.nombre ?? null,
          codigos: { registroIntervencion: e.codigo_registro_intervencion },
        },
      };
    },

    async misPendientes() {
      const { data, error } = await db.rpc("mis_pendientes").maybeSingle();
      if (error) throw aDomainError(error);
      return {
        sinFirma: data?.sin_firma ?? false,
        sinCodigos: data?.sin_codigos ?? false,
        diasDemo: data?.dias_demo ?? null,
      };
    },

    async miPerfil(actor: Actor) {
      const [persona, empresa] = await Promise.all([
        actor.personaId
          ? db
              .from("personas")
              .select("nombres, apellidos, cargo:cargos!personas_cargo_fkey(nombre)")
              .eq("id", actor.personaId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
        actor.empresaId
          ? db
              .from("empresas")
              .select("nombre")
              .eq("id", actor.empresaId)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ]);
      if (persona.error) throw aDomainError(persona.error);
      if (empresa.error) throw aDomainError(empresa.error);
      return {
        nombre: persona.data ? nombreCompleto(persona.data) : null,
        cargo: persona.data?.cargo?.nombre ?? null,
        empresa: empresa.data?.nombre ?? null,
      };
    },
  };
}
