import "server-only";
import { lista, rpc, una } from "@/modules/trabajos/infrastructure/trabajos-repositorio";
import { aDomainError } from "@/shared/supabase/errores";
import type { SupabaseServidor } from "@/shared/supabase/server";
import { err, ok } from "@/shared/kernel/result";
import type { Json } from "@/shared/supabase/database.types";
import type { FotoEquipo } from "../domain/cierre";
import { esEstado } from "../domain/estados";
import type {
  EstatusRepositorio,
  LectorEstatus,
  Situacion,
} from "../application/repositorios";

const situacion = (s: string | null): Situacion => (s === "CERRADO" ? "CERRADO" : "BORRADOR");
const num = (v: number | null) => (v === null ? null : Number(v));
// Equipos de una foto de la auditoría (jsonb).
const fotos = (j: Json | null): FotoEquipo[] =>
  ((j as { equipos?: FotoEquipo[] } | null)?.equipos ?? []).filter((e) => esEstado(e.estado));

export function crearLectorEstatus(db: SupabaseServidor): LectorEstatus {
  return {
    async reportes(limite) {
      const filas = await db
        .from("v_estatus_resumen")
        .select("id, fecha, situacion, total, operativos, stand_by")
        .order("fecha", { ascending: false })
        .limit(limite)
        .then(lista);
      return filas.map((r) => ({
        id: r.id ?? "",
        fecha: r.fecha ?? "",
        situacion: situacion(r.situacion),
        total: r.total ?? 0,
        disponibles: (r.operativos ?? 0) + (r.stand_by ?? 0),
      }));
    },

    async cabecera(fecha) {
      const [r] = await db.rpc("estatus_reporte", { p_fecha: fecha }).then(lista);
      return r
        ? {
            id: r.id,
            fecha: r.fecha,
            situacion: situacion(r.situacion),
            observaciones: r.observaciones,
            baseFecha: r.base_fecha,
            cerradoEn: r.cerrado_en,
            cerradoPor: r.cerrado_por,
            vbPersonaId: r.vb_persona_id,
            vbNombre: r.vb_nombre,
            vbInsertadoPor: r.vb_insertado_por,
            reabierto: r.reabierto,
          }
        : null;
    },

    async supervisores() {
      const filas = await db.rpc("estatus_supervisores").then(lista);
      return filas.map((s) => ({
        personaId: s.persona_id,
        nombre: s.nombre,
        cargo: s.cargo,
        tieneFirma: s.tiene_firma,
      }));
    },

    async auditoria(reporteId) {
      const filas = await db.rpc("estatus_auditoria_de", { p_reporte: reporteId }).then(lista);
      return filas.map((x) => ({
        accion: x.accion === "RECIERRE" ? "RECIERRE" : "REAPERTURA",
        creadoEn: x.creado_en,
        persona: x.persona,
        motivo: x.motivo,
        antes: fotos(x.antes),
        despues: fotos(x.despues),
        codigos: (x.codigos ?? {}) as Record<string, string>,
      }));
    },

    async detalle(reporteId) {
      const filas = await db.rpc("estatus_detalle", { p_reporte: reporteId }).then(lista);
      return filas.map((d) => ({
        equipoId: d.equipo_id,
        codigo: d.codigo,
        descripcion: [d.marca, d.modelo].filter(Boolean).join(" "),
        categoriaId: d.categoria_id,
        categoria: d.categoria,
        categoriaOrden: d.categoria_orden,
        estado: esEstado(d.estado) ? d.estado : "OPERATIVO",
        horas: num(d.horas),
        motivo: d.motivo ?? "",
        ubicacionId: d.ubicacion_id,
        ubicacion: d.ubicacion,
        ubicacionMaestro: d.ubicacion_maestro,
        nuevo: d.nuevo,
      }));
    },

    async ubicaciones() {
      return db
        .from("ubicaciones")
        .select("id, nombre")
        .eq("activo", true)
        .order("nombre")
        .then(lista);
    },

    async zona() {
      const e = await db.from("empresas").select("zona_horaria").maybeSingle().then(una);
      return e?.zona_horaria ?? "America/Lima";
    },
  };
}

export function crearEstatusRepositorio(db: SupabaseServidor): EstatusRepositorio {
  return {
    async crear(fecha) {
      const { data, error } = await db.rpc("crear_estatus_reporte", { p_fecha: fecha });
      return error ? err(aDomainError(error)) : ok(data);
    },

    guardarEquipo(d) {
      return rpc(
        db.rpc("guardar_estatus_equipo", {
          p_reporte: d.reporteId,
          p_equipo: d.equipoId,
          p_datos: {
            estado: d.estado,
            horas: d.horas,
            motivo: d.motivo,
            ubicacion_id: d.ubicacionNueva ? null : d.ubicacionId || null,
            ubicacion_nueva: d.ubicacionNueva || null,
          },
        }),
      );
    },

    guardarObservaciones(d) {
      return rpc(
        db.rpc("guardar_estatus_observaciones", { p_reporte: d.reporteId, p_texto: d.texto }),
      );
    },

    async agregarNuevos(reporteId) {
      const { data, error } = await db.rpc("agregar_estatus_equipos_nuevos", {
        p_reporte: reporteId,
      });
      return error ? err(aDomainError(error)) : ok(data);
    },

    eliminar(reporteId) {
      return rpc(db.rpc("eliminar_estatus_borrador", { p_reporte: reporteId }));
    },

    cerrar(d) {
      return rpc(
        db.rpc("cerrar_estatus_reporte", {
          p_reporte: d.reporteId,
          p_vb_persona: d.vbPersonaId || null,
          p_autorizado: d.autorizado,
        }),
      );
    },

    reabrir(d) {
      return rpc(db.rpc("reabrir_estatus_reporte", { p_reporte: d.reporteId, p_motivo: d.motivo }));
    },
  };
}
