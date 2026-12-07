import "server-only";
import { CODIGO_SIN_CONFIGURAR } from "@/modules/identidad/domain/codigos-operaciones";
import {
  lista,
  rpc,
  urlsFirmadas,
} from "@/modules/trabajos/infrastructure/trabajos-repositorio";
import { err, ok } from "@/shared/kernel/result";
import { DomainError } from "@/shared/kernel/errors";
import { aDomainError } from "@/shared/supabase/errores";
import type { Database } from "@/shared/supabase/database.types";
import type { SupabaseServidor } from "@/shared/supabase/server";
import type { DatosF40, TipoParada } from "../application/esquemas";
import type { EstadoFinal } from "../application/repositorios";
import type {
  ResponsableDemora,
  ResponsableParada,
} from "../domain/responsables";
import type {
  EstadoIntervencion,
  EstadoVb,
  LectorIntervenciones,
  Intervencion,
  IntervencionesRepositorio,
  ResultadoImportacion,
} from "../application/repositorios";

type FilaReporte =
  Database["public"]["Functions"]["intervenciones_reporte"]["Returns"][number];

const num = (v: number | string | null) => (v === null ? null : Number(v));

// Lo que devuelve intervencion_detalle (jsonb).
type Detalle = {
  motivo_id: string;
  lugar_id: string | null;
  frente_id: string | null;
  vb_por: string | null;
  vb_en: string | null;
  sistemas: { sistema_id: string | null; nombre: string }[];
  tareas: { descripcion: string; tecnico: string | null; hh: number | null }[];
  materiales: {
    material: string;
    cantidad: number | null;
    unidad: string | null;
    observacion: string | null;
  }[];
  fotos: {
    id: string;
    ruta: string;
    etapa: "ANTES" | "DURANTE" | "DESPUES";
    descripcion: string | null;
  }[];
  firmas: {
    tipo: "RESPONSABLE" | "SUPERVISOR";
    nombre: string;
    cargo: string | null;
    ruta: string;
    fecha: string;
  }[];
  historial: {
    evento: "ENVIAR" | "EDITAR" | "APROBAR" | "OBSERVAR";
    nota: string | null;
    usuario: string | null;
    fecha: string;
  }[];
  cierra_backlog: { id: string; codigo: string } | null;
  registro_engrase_id: string | null;
  analisis: {
    componente: string | null;
    modo_falla: string | null;
    causas: string[];
    accion: string | null;
    estado_final: EstadoFinal;
    prox_horometro: number | null;
    prox_tipo: string | null;
  } | null;
  pendientes: {
    descripcion: string;
    backlog_id: string | null;
    backlog_codigo: string | null;
  }[];
};

// Los datos del F-40 como los lee _intervencion_guardar_f40 en la base.
function jsonF40(d: DatosF40) {
  return {
    fin: d.fin,
    horometro_fin: d.horometroFin,
    horas_reales: d.horasReales,
    tipo_parada: d.tipoParada,
    motivo_id: d.motivoId,
    motivo_otro: d.motivoOtro ?? "",
    turno: d.turno,
    lugar: d.lugar,
    frente: d.frente,
    area_parada: d.areaParada,
    area_parada_otro: d.areaParadaOtro ?? "",
    area_demora: d.areaDemora,
    area_demora_otro: d.areaDemoraOtro ?? "",
    supervisor_id: d.supervisorId,
    sistemas: [
      ...d.sistemas.map((id) => ({ sistema_id: id })),
      ...(d.sistemaOtro ? [{ otro: d.sistemaOtro }] : []),
    ],
    tareas: d.tareas.map((t) => ({ descripcion: t.descripcion })),
    materiales: d.materiales.map((m) => ({
      material: m.material,
      cantidad: m.cantidad ?? "",
      unidad: m.unidad ?? "",
      observacion: m.observacion ?? "",
    })),
    observaciones: d.observaciones ?? "",
    ...(d.engrase
      ? {
          engrase: {
            tipo_grasa_id: d.engrase.tipoGrasaId,
            completo: d.engrase.completo,
            observacion: d.engrase.observacion ?? "",
          },
        }
      : {}),
    fotos_meta: d.fotosMeta.map((f) => ({
      etapa: f.etapa,
      descripcion: f.descripcion ?? "",
    })),
  };
}

function aIntervencion(f: FilaReporte): Intervencion {
  return {
    id: f.id,
    codigo: f.codigo,
    equipoId: f.equipo_id,
    equipo: f.equipo,
    motivoCodigo: f.motivo_codigo,
    motivo: f.motivo,
    esPlanificado: f.es_planificado,
    inicio: f.inicio,
    fin: f.fin,
    duracionHoras: num(f.duracion_horas),
    horometroInicio: Number(f.horometro_inicio),
    horometroFin: num(f.horometro_fin),
    responsableId: f.responsable_id,
    responsable: f.responsable ?? "—",
    descripcion: f.descripcion,
    areaParada: f.area_parada as ResponsableParada | null,
    areaParadaOtro: f.area_parada_otro,
    areaDemora: f.area_demora as ResponsableDemora | null,
    areaDemoraOtro: f.area_demora_otro,
    estado: f.estado as EstadoIntervencion,
    cruceConfirmado: f.cruce_confirmado,
    backlog:
      f.backlog_id && f.backlog_codigo
        ? { id: f.backlog_id, codigo: f.backlog_codigo }
        : null,
    creadoPor: f.creado_por,
    version: f.version,
    supervisorId: f.supervisor_id,
    tipoParada: f.tipo_parada as TipoParada,
    turno: f.turno === "NOCHE" ? "NOCHE" : "DIA",
    lugar: f.lugar,
    frente: f.frente,
    horasReales: num(f.horas_reales),
    observaciones: f.observaciones,
    sintoma: f.sintoma,
    motivoOtro: f.motivo_otro,
    supervisor: f.supervisor,
    vbEstado: f.vb_estado as EstadoVb | null,
    vbNota: f.vb_nota,
    sistema: f.sistema,
    flota: f.flota,
    creadoEn: f.creado_en,
    nFotos: f.fotos,
  };
}

export function crearLectorIntervenciones(
  db: SupabaseServidor,
): LectorIntervenciones {
  return {
    async reporte(f) {
      const data = lista(
        await db.rpc("intervenciones_reporte", {
          p_desde: f.desde,
          p_hasta: f.hasta,
          p_abiertas: f.abiertas ?? false,
          ...(f.equipoId ? { p_equipo: f.equipoId } : {}),
        }),
      );
      return data.map(aIntervencion);
    },

    async ranking(p) {
      const data = lista(
        await db.rpc("intervenciones_ranking", {
          p_desde: p.desde,
          p_hasta: p.hasta,
        }),
      );
      return data.map((f) => ({
        equipoId: f.equipo_id,
        equipo: f.equipo,
        esPlanificado: f.es_planificado,
        inicio: f.inicio,
        duracionHoras: num(f.duracion_horas),
      }));
    },

    async motivo(id) {
      const { data: m } = await db
        .from("motivos_parada")
        .select("id, codigo, nombre, es_planificado")
        .eq("id", id)
        .eq("activo", true)
        .maybeSingle();
      return m
        ? {
            id: m.id,
            codigo: m.codigo,
            nombre: m.nombre,
            esPlanificado: m.es_planificado === true && m.codigo !== "MCI",
          }
        : null;
    },

    async obtener(id, conUrls = true) {
      const [filas, detalle] = await Promise.all([
        db
          .rpc("intervenciones_reporte", {
            p_desde: null,
            p_hasta: null,
            p_id: id,
          })
          .then(lista),
        db.rpc("intervencion_detalle", { p_id: id }),
      ]);
      const d = detalle.data as Detalle | null;
      if (!filas[0] || !d) return null;
      const urls = !conUrls
        ? new Map<string, string>()
        : await urlsFirmadas(db, [
            ...d.fotos.map((f) => f.ruta),
            ...d.firmas.map((f) => f.ruta),
          ]);
      return {
        ...aIntervencion(filas[0]),
        fotos: d.fotos.map((f) => ({
          id: f.id,
          ruta: f.ruta,
          url: urls.get(f.ruta) ?? null,
          etapa: f.etapa,
          descripcion: f.descripcion,
        })),
        motivoId: d.motivo_id,
        lugarId: d.lugar_id,
        frenteId: d.frente_id,
        sistemas: d.sistemas.map((x) => ({
          sistemaId: x.sistema_id,
          nombre: x.nombre,
        })),
        tareas: d.tareas.map((t) => ({ ...t, hh: num(t.hh) })),
        materiales: d.materiales.map((m) => ({
          ...m,
          cantidad: num(m.cantidad),
        })),
        firmas: d.firmas.map((f) => ({
          tipo: f.tipo,
          ruta: f.ruta,
          nombre: f.nombre,
          cargo: f.cargo,
          url: urls.get(f.ruta) ?? null,
          fecha: f.fecha,
        })),
        historial: d.historial.map((h) => ({
          evento: h.evento,
          nota: h.nota,
          usuario: h.usuario ?? "—",
          fecha: h.fecha,
        })),
        vbPor: d.vb_por,
        vbEn: d.vb_en,
        cierraBacklog: d.cierra_backlog,
        registroEngraseId: d.registro_engrase_id,
        analisis: d.analisis && {
          componente: d.analisis.componente,
          modoFalla: d.analisis.modo_falla,
          causas: d.analisis.causas,
          accion: d.analisis.accion,
          estadoFinal: d.analisis.estado_final,
          proxHorometro: num(d.analisis.prox_horometro),
          proxTipo: d.analisis.prox_tipo,
        },
        pendientes: d.pendientes.map((x) => ({
          descripcion: x.descripcion,
          backlogId: x.backlog_id,
          backlogCodigo: x.backlog_codigo,
        })),
      };
    },

    async miFirma() {
      const { data } = await db.rpc("mi_firma");
      return typeof data === "string" && data ? data : null;
    },

    async urls(rutas) {
      return Object.fromEntries(await urlsFirmadas(db, rutas));
    },

    async archivos(rutas) {
      const pares = await Promise.all(
        rutas.map(async (r) => {
          const { data } = await db.storage.from("archivos").download(r);
          return data
            ? ([r, new Uint8Array(await data.arrayBuffer())] as const)
            : null;
        }),
      );
      return new Map(pares.filter((x) => x !== null));
    },

    async empresaPdf(empresaId) {
      const { data } = await db
        .from("empresas")
        .select("nombre, codigo_registro_intervencion")
        .eq("id", empresaId)
        .maybeSingle();
      return {
        nombre: data?.nombre ?? "",
        codigo: data?.codigo_registro_intervencion ?? CODIGO_SIN_CONFIGURAR,
      };
    },

    async catalogosPdf(empresaId) {
      const [motivos, sistemas] = await Promise.all([
        db
          .from("motivos_parada")
          .select("codigo, nombre")
          .eq("empresa_id", empresaId)
          .eq("activo", true)
          .order("codigo")
          .then(lista),
        db
          .from("sistemas_mantenimiento")
          .select("nombre")
          .eq("empresa_id", empresaId)
          .eq("activo", true)
          .order("orden")
          .order("nombre")
          .then(lista),
      ]);
      return { motivos, sistemas };
    },

    async opciones() {
      const [
        equipos,
        motivos,
        personas,
        ubicaciones,
        sistemas,
        supervisores,
        tiposGrasa,
        empresa,
      ] = await Promise.all([
        db.rpc("equipos_para_intervenciones").then(lista),
        db
          .from("motivos_parada")
          .select("id, codigo, nombre, es_planificado")
          .eq("activo", true)
          .order("codigo")
          .then(lista),
        db.rpc("personas_activas").then(lista),
        db
          .from("ubicaciones")
          .select("id, nombre, tipo")
          .eq("activo", true)
          .in("tipo", ["LUGAR", "FRENTE"])
          .order("orden")
          .order("nombre")
          .then(lista),
        db
          .from("sistemas_mantenimiento")
          .select("id, nombre")
          .eq("activo", true)
          .order("orden")
          .order("nombre")
          .then(lista),
        db.rpc("supervisores_para_intervenciones").then(lista),
        db
          .from("tipos_grasa")
          .select("id, nombre")
          .eq("activo", true)
          .order("nombre")
          .then(lista),
        db
          .from("empresas")
          .select("nombre, codigo_registro_intervencion")
          .maybeSingle()
          .then((r) => r.data),
      ]);
      const ubic = (tipo: string) =>
        ubicaciones
          .filter((u) => u.tipo === tipo)
          .map(({ id, nombre }) => ({ id, nombre }));
      return {
        empresa: empresa?.nombre ?? "",
        codigoRegistroIntervencion:
          empresa?.codigo_registro_intervencion ?? CODIGO_SIN_CONFIGURAR,
        equipos: equipos.map((e) => ({
          id: e.id,
          codigo: e.codigo,
          categoria: e.categoria,
          movilizado: e.movilizado,
          horometro: Number(e.horometro),
          // Solo «HORAS» lleva el tope de 24 en el navegador; si no llega, no se topa (el trigger igual revisa).
          tipoMedidor: e.tipo_medidor === "HORAS" ? "HORAS" : "KILOMETROS",
          frenteId: e.frente_id,
          lugarId: e.lugar_id,
        })),
        motivos: motivos.map((m) => ({
          id: m.id,
          codigo: m.codigo,
          nombre: m.nombre,
          esPlanificado: m.es_planificado === true && m.codigo !== "MCI",
        })),
        personas,
        lugares: ubic("LUGAR"),
        frentes: ubic("FRENTE"),
        sistemas,
        supervisores: supervisores.map(({ tiene_firma, ...x }) => ({
          ...x,
          tieneFirma: tiene_firma,
        })),
        tiposGrasa,
      };
    },
  };
}

export function crearIntervencionesRepositorio(
  db: SupabaseServidor,
): IntervencionesRepositorio {
  return {
    async iniciar(d, fotos, confirmar, clave) {
      const { data, error } = await db.rpc("iniciar_intervencion", {
        p_datos: {
          equipo_id: d.equipoId,
          motivo_id: d.motivoId,
          tipo_parada: d.tipoParada,
          turno: d.turno,
          lugar_id: d.lugarId,
          frente_id: d.frenteId,
          inicio: d.inicio,
          horometro_inicio: d.horometroInicio,
          responsable_id: d.responsableId ?? "",
          responsable_externo: d.responsableExterno ?? "",
          sintoma: d.sintoma ?? "",
        },
        p_fotos: fotos,
        p_confirmar_cruce: confirmar,
        p_clave: clave,
      });
      if (error) return err(aDomainError(error));
      return ok({ id: data });
    },

    cerrar: (id, d, fotos, confirmar, clave) =>
      rpc(
        db.rpc("cerrar_intervencion", {
          p_intervencion: id,
          p_datos: jsonF40(d),
          p_fotos: fotos,
          p_confirmar_cruce: confirmar,
          p_clave: clave,
        }),
      ),

    async registrar(d, fotos, confirmar, clave) {
      // Devuelve también el código (para el aviso), en el mismo viaje.
      const { data, error } = await db.rpc("registrar_intervencion_codigo", {
        p_datos: {
          ...jsonF40(d),
          equipo_id: d.equipoId,
          inicio: d.inicio,
          horometro_inicio: d.horometroInicio,
          responsable_id: d.responsableId ?? "",
          responsable_externo: d.responsableExterno ?? "",
        },
        p_fotos: fotos,
        p_confirmar_cruce: confirmar,
        p_clave: clave,
      });
      if (error) return err(aDomainError(error));
      const fila = data?.[0];
      if (!fila)
        return err(new DomainError("NOT_FOUND", "intervencion no existe"));
      return ok({ id: fila.id, codigo: fila.codigo });
    },

    editar: (id, d, fotos, quitar, version, confirmar, clave) =>
      rpc(
        db.rpc("editar_intervencion", {
          p_intervencion: id,
          p_datos: jsonF40(d),
          p_fotos: fotos,
          p_quitar: quitar,
          p_version: version,
          p_confirmar_cruce: confirmar,
          p_clave: clave,
        }),
      ),

    darVb: (id, aprobar, nota, clave) =>
      rpc(
        db.rpc("dar_vb_intervencion", {
          p_intervencion: id,
          p_aprobar: aprobar,
          p_nota: nota ?? "",
          p_clave: clave,
        }),
      ),

    eliminar: (id) =>
      rpc(db.rpc("eliminar_intervencion", { p_intervencion: id })),

    async cerrarOt(backlogId, d, fotos, confirmar, clave) {
      const { data, error } = await db.rpc("cerrar_ot_con_reporte", {
        p_backlog: backlogId,
        p_datos: {
          ...jsonF40(d),
          inicio: d.inicio,
          horometro_inicio: d.horometroInicio,
          responsable_id: d.responsableId ?? "",
          responsable_externo: d.responsableExterno ?? "",
          sintoma: d.sintoma ?? "",
          componente: d.componente ?? "",
          modo_falla: d.modoFalla ?? "",
          causas: [...d.causas, ...(d.causaOtra ? [d.causaOtra] : [])],
          accion: d.accion ?? "",
          estado_final: d.estadoFinal,
          prox_horometro: d.proxHorometro ?? "",
          prox_tipo: d.proxTipo ?? "",
          pendientes: d.pendientes,
          generar_backlogs: d.generarBacklogs,
        },
        p_fotos: fotos,
        p_confirmar_cruce: confirmar,
        p_clave: clave,
      });
      if (error) return err(aDomainError(error));
      return ok({ id: data });
    },

    async importar(filas) {
      const { data, error } = await db.rpc("importar_intervenciones", {
        p_filas: filas.map((f) => ({
          fila: f.fila,
          id_importacion: f.idImportacion,
          equipo: f.equipo,
          motivo: f.motivo,
          inicio: f.inicio,
          fin: f.fin,
          horometro_inicio: f.horometroInicio,
          horometro_fin: f.horometroFin,
          descripcion: f.descripcion,
          responsable: f.responsable,
          area_demora: f.areaDemora ?? "",
          area_parada: f.areaParada ?? "",
        })),
      });
      if (error) return err(aDomainError(error));
      return ok(data as ResultadoImportacion[]);
    },
  };
}
