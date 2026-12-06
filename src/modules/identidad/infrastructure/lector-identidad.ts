import "server-only";
import type { Actor } from "@/shared/kernel/actor";
import { aDomainError } from "@/shared/supabase/errores";
import type { SupabaseServidor } from "@/shared/supabase/server";
import type { LectorIdentidad, Personal } from "../application/consultas";
import { nombreCompleto } from "../domain/reglas-persona-cuenta";

export function crearLectorIdentidad(db: SupabaseServidor): LectorIdentidad {
  return {
    async personal(empresaId): Promise<Personal | null> {
      // null: la del usuario (RLS), para pedirla a la vez que el acceso.
      const de = (col: "id" | "empresa_id") => (empresaId ? { [col]: empresaId } : {});
      const [empresa, personas, cuentas, usados, tope, cargos] = await Promise.all([
        db
          .from("empresas")
          .select("id, nombre")
          .match(de("id"))
          .maybeSingle(),
        db
          .from("personas")
          .select(
            "id, nombres, apellidos, tipo_documento, numero_documento, cargo_id, cargo:cargos!personas_cargo_fkey(nombre), telefono, tipo_vinculo, estado",
          )
          .match(de("empresa_id"))
          .order("estado")
          .order("apellidos")
          .limit(500),
        db
          .from("usuarios")
          .select(
            "id, correo, rol, persona_id, estado, debe_cambiar_clave, ultimo_acceso_en",
          )
          .match(de("empresa_id"))
          .order("rol")
          .order("correo"),
        db
          .from("usuarios")
          .select("id", { count: "exact", head: true })
          .match(de("empresa_id"))
          .eq("estado", "ACTIVA"),
        db.rpc("cupo_cuentas", { p_empresa_id: empresaId }),
        db
          .from("cargos")
          .select("id, nombre, activo")
          .match(de("empresa_id"))
          .order("nombre")
          .limit(500),
      ]);
      for (const r of [empresa, personas, cuentas, usados, tope, cargos]) {
        if (r.error) throw aDomainError(r.error);
      }
      if (!empresa.data) return null;

      const filasPersonas = personas.data ?? [];
      const nombrePorId = new Map(
        filasPersonas.map((p) => [p.id, nombreCompleto(p)]),
      );
      const cuentaPorPersona = new Map(
        (cuentas.data ?? []).flatMap((c) =>
          c.persona_id ? [[c.persona_id, c.id] as const] : [],
        ),
      );

      return {
        empresa: { id: empresa.data.id, nombre: empresa.data.nombre },
        cupo: { usados: usados.count ?? 0, maximo: tope.data ?? null },
        cargos: cargos.data ?? [],
        personas: filasPersonas.map((p) => ({
          id: p.id,
          nombres: p.nombres,
          apellidos: p.apellidos,
          documento: p.numero_documento
            ? `${p.tipo_documento} ${p.numero_documento}`
            : null,
          tipoDocumento: p.tipo_documento,
          numeroDocumento: p.numero_documento,
          cargo: p.cargo?.nombre ?? null,
          cargoId: p.cargo_id,
          telefono: p.telefono,
          tipoVinculo: p.tipo_vinculo,
          activa: p.estado === "ACTIVA",
          cuentaId: cuentaPorPersona.get(p.id) ?? null,
        })),
        cuentas: (cuentas.data ?? []).map((c) => ({
          id: c.id,
          correo: c.correo,
          rol: c.rol,
          persona: c.persona_id
            ? { id: c.persona_id, nombre: nombrePorId.get(c.persona_id) ?? "—" }
            : null,
          activa: c.estado === "ACTIVA",
          debeCambiarClave: c.debe_cambiar_clave,
          ultimoAcceso: c.ultimo_acceso_en,
        })),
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
              .select("nombre, razon_social, ruc, correo_contacto, zona_horaria, estado, planes(nombre)")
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
        },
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
