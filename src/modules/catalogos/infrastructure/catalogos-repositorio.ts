import "server-only";
import { DomainError } from "@/shared/kernel/errors";
import { err, ok, type Result } from "@/shared/kernel/result";
import { aDomainError } from "@/shared/supabase/errores";
import type { SupabaseServidor } from "@/shared/supabase/server";
import {
  CATALOGOS,
  camposEditables,
  type CodigoCatalogo,
  type Valores,
} from "../domain/catalogos";
import { POR_PAGINA_TABLA } from "@/shared/kernel/pagina";
import { paginaSegura } from "@/shared/supabase/pagina";
import type { ConsultaCatalogo } from "../application/esquemas";
import type { CatalogosRepositorio, Elemento } from "../application/repositorios";

// Una sola implementación para las 11 tablas. El nombre de tabla sale de la lista cerrada CODIGOS_CATALOGO
// y las columnas, de la definición del catálogo; el cast solo calla al cliente tipado, que no acepta uniones.
const tabla = (db: SupabaseServidor, c: CodigoCatalogo) =>
  db.from(c as "ubicaciones");

// Solo columnas editables del catálogo, aunque lleguen más claves.
function columnas(c: CodigoCatalogo, v: Valores) {
  return Object.fromEntries(
    camposEditables(CATALOGOS[c]).map((campo) => [
      campo.clave,
      v[campo.clave] ?? null,
    ]),
  );
}

const unaFila = (n: number): Result<void> =>
  n === 0
    ? err(new DomainError("NOT_FOUND", "elemento no existe"))
    : ok(undefined);

function aElemento(c: CodigoCatalogo, f: Record<string, unknown>): Elemento {
  const def = CATALOGOS[c];
  return {
    id: String(f.id),
    activo: Boolean(f.activo),
    valores: Object.fromEntries(
      def.campos.map((campo) => {
        const v = f[campo.clave];
        // numeric llega como texto desde PostgREST.
        return [
          campo.clave,
          campo.tipo === "numero" && v !== null ? Number(v) : (v as Valores[string]),
        ];
      }),
    ),
  };
}

// Filtros, orden y rango de una página en una sola consulta (con el total). La búsqueda va sobre el
// campo principal (nombre o descripción) y ya viene saneada.
function consultaPagina(db: SupabaseServidor, k: ConsultaCatalogo, pagina: number) {
  const def = CATALOGOS[k.c];
  let q = tabla(db, k.c).select("*", { count: "exact" });
  if (k.estado !== "todos") q = q.eq("activo", k.estado === "activos");
  if (k.q) q = q.ilike(def.principal as "nombre", `%${k.q}%`);
  if (k.orden === "principal") {
    q = q.order(def.principal as "nombre", { ascending: k.dir === "asc" });
  } else {
    for (const col of def.ordenarPor) q = q.order(col as "nombre", { nullsFirst: false });
  }
  const desde = (pagina - 1) * POR_PAGINA_TABLA;
  return q.order("id").range(desde, desde + POR_PAGINA_TABLA - 1);
}

export function crearCatalogosRepositorio(
  db: SupabaseServidor,
): CatalogosRepositorio {
  return {
    async listar(c, empresaId) {
      const def = CATALOGOS[c];
      // null: la del usuario (RLS).
      let q = tabla(db, c).select("*").match(empresaId ? { empresa_id: empresaId } : {});
      for (const col of def.ordenarPor) {
        q = q.order(col as "nombre", { nullsFirst: false });
      }
      const { data, error } = await q.limit(1000);
      if (error) throw aDomainError(error);
      return (data as unknown as Record<string, unknown>[]).map((f) => aElemento(c, f));
    },

    async pagina(k) {
      const r = await paginaSegura((p) => consultaPagina(db, k, p), k.pagina);
      if (r.error) throw aDomainError(r.error);
      return {
        filas: ((r.data ?? []) as unknown as Record<string, unknown>[]).map((f) =>
          aElemento(k.c, f),
        ),
        total: r.count ?? 0,
        pagina: r.pagina,
      };
    },

    async crear(c, empresaId, v) {
      const { error } = await tabla(db, c).insert({
        empresa_id: empresaId,
        ...columnas(c, v),
      } as never);
      if (error) return err(aDomainError(error));
      return ok(undefined);
    },

    async actualizar(c, id, v) {
      const { data, error } = await tabla(db, c)
        .update(columnas(c, v) as never)
        .eq("id", id)
        .select("id");
      if (error) return err(aDomainError(error));
      return unaFila(data.length);
    },

    async cambiarActivo(c, id, activo) {
      const { data, error } = await tabla(db, c)
        .update({ activo })
        .eq("id", id)
        .select("id");
      if (error) return err(aDomainError(error));
      return unaFila(data.length);
    },
  };
}
