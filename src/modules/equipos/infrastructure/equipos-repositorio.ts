import "server-only";
import { DomainError } from "@/shared/kernel/errors";
import { POR_PAGINA_TABLA } from "@/shared/kernel/pagina";
import { paginaSegura } from "@/shared/supabase/pagina";
import { err, ok } from "@/shared/kernel/result";
import { aDomainError } from "@/shared/supabase/errores";
import type { Database } from "@/shared/supabase/database.types";
import type { SupabaseServidor } from "@/shared/supabase/server";
import type { RefCatalogo } from "../domain/importacion";
import type {
  EstadoMovilizacion,
  EstadoOperativo,
  OrigenLectura,
} from "../domain/equipo";
import type { ConsultaEquipos, DatosEquipo } from "../application/esquemas";
import type {
  EquipoFila,
  EquiposRepositorio,
  LectorEquipos,
  ResultadoFilaImportada,
} from "../application/repositorios";

type FilaEquipo = Database["public"]["Tables"]["equipos"]["Row"];

const COLUMNA_ORDEN = {
  codigo: "codigo",
  horometro: "horometro_actual",
  estado: "estado_operativo",
} as const;

// Filtros, orden y rango de una página de la lista, en una sola consulta (con el total).
function consultaPagina(
  db: SupabaseServidor,
  c: ConsultaEquipos,
  pagina: number,
) {
  let q = db
    .from("equipos")
    .select("*", { count: "exact" })
    .is("eliminado_en", null);
  if (c.vista === "activos") q = q.neq("estado_movilizacion", "DESMOVILIZADO");
  if (c.vista === "inactivos") q = q.eq("estado_movilizacion", "DESMOVILIZADO");
  if (c.estado) q = q.eq("estado_operativo", c.estado);
  if (c.categoria) q = q.eq("categoria_id", c.categoria);
  // c.q ya viene sin comas, paréntesis ni comodines (sanearBusqueda en el schema).
  if (c.q) {
    const t = `%${c.q}%`;
    q = q.or(`codigo.ilike.${t},marca.ilike.${t},modelo.ilike.${t}`);
  }
  const desde = (pagina - 1) * POR_PAGINA_TABLA;
  return q
    .order(COLUMNA_ORDEN[c.orden], { ascending: c.dir === "asc" })
    .order("codigo")
    .range(desde, desde + POR_PAGINA_TABLA - 1);
}

// Un viaje: convierte el texto de categoría/ubicación en sus ids (las crea si no existen).
async function columnas(db: SupabaseServidor, d: DatosEquipo) {
  const { data, error } = await db.rpc("resolver_catalogo_equipo", {
    p_categoria: d.categoria,
    p_ubicacion: d.ubicacion ?? "",
  });
  if (error) return err(aDomainError(error));
  const ids = data as { categoria_id: string; ubicacion_id: string | null };
  return ok({
    codigo: d.codigo,
    categoria_id: ids.categoria_id,
    ubicacion_id: ids.ubicacion_id,
    marca: d.marca,
    modelo: d.modelo,
    numero_serie: d.numeroSerie,
    id_externo: d.idExterno,
    estado_operativo: d.estadoOperativo,
    estado_movilizacion: d.estadoMovilizacion,
    incluir_en_estatus: d.incluirEnEstatus,
  });
}

// Nombres de categorías y ubicaciones de la empresa (RLS), para mostrar junto a cada equipo.
async function nombres(db: SupabaseServidor) {
  const [cats, ubis] = await Promise.all([
    db.from("categorias_equipo").select("id, nombre, tipo_medidor"),
    db.from("ubicaciones").select("id, nombre"),
  ]);
  if (cats.error) throw aDomainError(cats.error);
  if (ubis.error) throw aDomainError(ubis.error);
  return {
    categoria: new Map(cats.data.map((c) => [c.id, c])),
    ubicacion: new Map(ubis.data.map((u) => [u.id, u.nombre])),
  };
}

function aFila(
  f: FilaEquipo,
  n: Awaited<ReturnType<typeof nombres>>,
): EquipoFila {
  const cat = n.categoria.get(f.categoria_id);
  return {
    id: f.id,
    codigo: f.codigo,
    marca: f.marca,
    modelo: f.modelo,
    categoria: cat?.nombre ?? "—",
    tipoMedidor: cat?.tipo_medidor === "KILOMETROS" ? "KILOMETROS" : "HORAS",
    ubicacion: f.ubicacion_id
      ? (n.ubicacion.get(f.ubicacion_id) ?? null)
      : null,
    estadoOperativo: f.estado_operativo as EstadoOperativo,
    estadoMovilizacion: f.estado_movilizacion as EstadoMovilizacion,
    // numeric llega como texto desde PostgREST.
    horometroActual: Number(f.horometro_actual),
    horometroActualEn: f.horometro_actual_en,
  };
}

export function crearLectorEquipos(db: SupabaseServidor): LectorEquipos {
  return {
    async listar() {
      // Solo para el Excel de reportes (la lista usa pagina()). shortcut: hasta 1000 equipos; exportar por lotes si una flota pasa de eso.
      const [{ data, error }, n] = await Promise.all([
        db
          .from("equipos")
          .select("*")
          .is("eliminado_en", null)
          .order("codigo")
          .limit(1000),
        nombres(db),
      ]);
      if (error) throw aDomainError(error);
      return data.map((f) => aFila(f, n));
    },

    async pagina(c) {
      // Los nombres (y las categorías del filtro) van a la vez que la página: un viaje.
      const [r, n] = await Promise.all([
        paginaSegura((p) => consultaPagina(db, c, p), c.pagina),
        nombres(db),
      ]);
      if (r.error) throw aDomainError(r.error);
      const categorias = [...n.categoria.values()]
        .map((x) => ({ id: x.id, nombre: x.nombre }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
      return {
        filas: (r.data ?? []).map((f) => aFila(f, n)),
        total: r.count ?? 0,
        pagina: r.pagina,
        categorias,
      };
    },

    async obtener(id) {
      // Los nombres van a la vez que el equipo: un viaje, no dos.
      const [{ data, error }, n] = await Promise.all([
        db
          .from("equipos")
          .select("*")
          .eq("id", id)
          .is("eliminado_en", null)
          .maybeSingle(),
        nombres(db),
      ]);
      if (error) throw aDomainError(error);
      if (!data) return null;
      return {
        ...aFila(data, n),
        categoriaId: data.categoria_id,
        ubicacionId: data.ubicacion_id,
        numeroSerie: data.numero_serie,
        idExterno: data.id_externo,
        incluirEnEstatus: data.incluir_en_estatus,
        version: data.version,
        creadoEn: data.creado_en,
      };
    },

    async lecturas(equipoId) {
      const [{ data, error }, autores] = await Promise.all([
        db
          .from("lecturas_horometro")
          .select(
            "id, valor, fecha, origen_tipo, es_correccion, motivo_correccion, creado_en",
          )
          .eq("equipo_id", equipoId)
          .order("creado_en", { ascending: false })
          .limit(500),
        db.rpc("autores_lecturas", { p_equipo: equipoId }),
      ]);
      if (error) throw aDomainError(error);
      if (autores.error) throw aDomainError(autores.error);
      const autor = new Map(
        autores.data.map((a) => [a.lectura_id, a.nombre] as const),
      );
      return data.map((l) => ({
        id: l.id,
        valor: Number(l.valor),
        fecha: l.fecha,
        origen: l.origen_tipo as OrigenLectura,
        esCorreccion: l.es_correccion,
        motivo: l.motivo_correccion,
        creadoEn: l.creado_en,
        autor: autor.get(l.id) || null,
      }));
    },
  };
}

export function crearEquiposRepositorio(
  db: SupabaseServidor,
): EquiposRepositorio {
  return {
    async crear(empresaId, d) {
      const c = await columnas(db, d);
      if (!c.ok) return c;
      const { data, error } = await db
        .from("equipos")
        .insert({
          empresa_id: empresaId,
          ...c.value,
          horometro_actual: d.horometroInicial,
        })
        .select("id")
        .single();
      if (error) return err(aDomainError(error));
      return ok({ id: data.id });
    },

    async actualizar(id, version, d) {
      const c = await columnas(db, d);
      if (!c.ok) return c;
      const { data, error } = await db
        .from("equipos")
        .update(c.value)
        .eq("id", id)
        .eq("version", version)
        .select("id");
      if (error) return err(aDomainError(error));
      if (data.length === 0) {
        return err(
          new DomainError("CONFLICT", "otro lo cambió o no puede editarlo"),
        );
      }
      return ok(undefined);
    },

    async cambiarMovilizacion(id, estado) {
      const { data, error } = await db
        .from("equipos")
        .update({ estado_movilizacion: estado })
        .eq("id", id)
        .select("id");
      if (error) return err(aDomainError(error));
      if (data.length === 0) {
        return err(new DomainError("NOT_FOUND", "equipo no existe"));
      }
      return ok(undefined);
    },

    async paraLectura(id) {
      // La zona horaria de la empresa llega en la misma consulta (join por la FK).
      const { data, error } = await db
        .from("equipos")
        .select(
          "id, empresa_id, horometro_actual, estado_movilizacion, empresas(zona_horaria)",
        )
        .eq("id", id)
        .is("eliminado_en", null)
        .maybeSingle();
      if (error) return err(aDomainError(error));
      if (!data) return err(new DomainError("NOT_FOUND", "equipo no existe"));
      return ok({
        id: data.id,
        empresaId: data.empresa_id,
        horometroActual: Number(data.horometro_actual),
        estadoMovilizacion: data.estado_movilizacion as EstadoMovilizacion,
        zonaHoraria: data.empresas?.zona_horaria ?? "America/Lima",
      });
    },

    async insertarLectura(d) {
      const { error } = await db.from("lecturas_horometro").insert({
        empresa_id: d.empresaId,
        equipo_id: d.equipoId,
        valor: d.valor,
        fecha: d.fecha,
        origen_tipo: "MANUAL",
        es_correccion: d.esCorreccion,
        motivo_correccion: d.motivo,
      });
      if (error) return err(aDomainError(error));
      return ok(undefined);
    },

    async importar({ categorias, ubicaciones, validas }) {
      // Guardada → *_id; nueva de este archivo → nombre (la base la busca tras crearla).
      const ref = (r: RefCatalogo | null, campo: string) =>
        r === null
          ? {}
          : "id" in r
            ? { [`${campo}_id`]: r.id }
            : { [campo]: r.nombre };
      const { data, error } = await db.rpc("importar_flota", {
        p_datos: {
          categorias: categorias.map((c) => ({
            nombre: c.nombre,
            tipo_medidor: c.tipoMedidor,
          })),
          ubicaciones,
          filas: validas.map(({ fila, equipo: e }) => ({
            fila,
            codigo: e.codigo,
            ...ref(e.categoria, "categoria"),
            ...ref(e.ubicacion, "ubicacion"),
            marca: e.marca,
            modelo: e.modelo,
            numero_serie: e.numeroSerie,
            id_externo: e.idExterno,
            estado_operativo: e.estadoOperativo,
            horometro: e.horometro,
          })),
        },
      });
      if (error) return err(aDomainError(error));
      const r = data as {
        filas: ResultadoFilaImportada[];
        categorias: string[];
        ubicaciones: string[];
      };
      return ok({
        filas: r.filas,
        categoriasCreadas: r.categorias,
        ubicacionesCreadas: r.ubicaciones,
      });
    },
  };
}
