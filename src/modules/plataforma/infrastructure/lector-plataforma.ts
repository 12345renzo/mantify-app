import "server-only";
import { POR_PAGINA_TABLA } from "@/shared/kernel/pagina";
import { paginaSegura } from "@/shared/supabase/pagina";
import { hoyEn } from "@/shared/kernel/fechas";
import { aDomainError } from "@/shared/supabase/errores";
import type { SupabaseServidor } from "@/shared/supabase/server";
import {
  ESTADOS_MEMBRESIA,
  type EstadoMembresia,
} from "../domain/estado-membresia";
import type {
  DetalleEmpresa,
  EmpresaResumen,
  LectorPlataforma,
  Plan,
} from "../application/consultas";

type FilaPlan = {
  id: string;
  codigo: string;
  nombre: string;
  max_accesos: number | null;
  precio_mensual: number;
  moneda: string;
  dias: number;
};

const aPlan = (p: FilaPlan): Plan => ({
  id: p.id,
  codigo: p.codigo,
  nombre: p.nombre,
  maxAccesos: p.max_accesos,
  precioMensual: Number(p.precio_mensual),
  moneda: p.moneda,
  dias: p.dias,
});

const aEstado = (v: string | null): EstadoMembresia =>
  ESTADOS_MEMBRESIA.find((e) => e === v) ?? "INACTIVA";

const COLUMNAS_EMPRESA =
  "empresa_id, nombre, ruc, razon_social, correo_contacto, logo_ruta, plan_id, estado, fecha_inicio, fecha_fin, dias_gracia, motivo_inactivacion, cuentas";

type FilaEmpresa = {
  empresa_id: string | null;
  nombre: string | null;
  ruc: string | null;
  razon_social: string | null;
  correo_contacto: string | null;
  logo_ruta: string | null;
  plan_id: string | null;
  estado: string | null;
  fecha_inicio: string | null;
  fecha_fin: string | null;
  dias_gracia: number | null;
  motivo_inactivacion: string | null;
  cuentas: number | null;
};

// Una fila de v_empresas_estado (todas sus columnas son nullable por ser vista).
const aEmpresa = (f: FilaEmpresa): EmpresaResumen[] =>
  f.empresa_id && f.nombre && f.ruc && f.plan_id
    ? [
        {
          id: f.empresa_id,
          nombre: f.nombre,
          ruc: f.ruc,
          razonSocial: f.razon_social,
          correoContacto: f.correo_contacto,
          tieneLogo: !!f.logo_ruta,
          planId: f.plan_id,
          estado: aEstado(f.estado),
          fechaInicio: f.fecha_inicio,
          fechaFin: f.fecha_fin,
          diasGracia: f.dias_gracia ?? 0,
          motivoInactivacion: f.motivo_inactivacion,
          cuentas: f.cuentas ?? 0,
        },
      ]
    : [];

const COLUMNAS_PLAN = "id, codigo, nombre, max_accesos, precio_mensual, moneda, dias";

// Planes activos. Sirve igual con sesión de superadmin o con el cliente público.
export async function leerPlanesActivos(
  db: Pick<SupabaseServidor, "from">,
): Promise<Plan[]> {
  const { data, error } = await db
    .from("planes")
    .select(COLUMNAS_PLAN)
    .eq("activo", true)
    .order("precio_mensual");
  if (error) throw aDomainError(error);
  return data.map(aPlan);
}

export function crearLectorPlataforma(db: SupabaseServidor): LectorPlataforma {
  return {
    listarPlanes: () => leerPlanesActivos(db),

    async listarEmpresas(): Promise<EmpresaResumen[]> {
      const { data, error } = await db
        .from("v_empresas_estado")
        .select(COLUMNAS_EMPRESA)
        .order("nombre")
        .limit(500);
      if (error) throw aDomainError(error);
      return data.flatMap(aEmpresa);
    },

    async empresasPagina(k) {
      const consultar = (pagina: number) => {
        let q = db.from("v_empresas_estado").select(COLUMNAS_EMPRESA, { count: "exact" });
        if (k.estado) q = q.eq("estado", k.estado);
        if (k.plan) q = q.eq("plan_id", k.plan);
        // k.q ya viene saneada (sanearBusqueda en el schema).
        if (k.q) q = q.or(`nombre.ilike.%${k.q}%,ruc.ilike.%${k.q}%`);
        const asc = k.dir === "asc";
        if (k.orden === "vence") q = q.order("fecha_fin", { ascending: asc, nullsFirst: false });
        if (k.orden === "estado") q = q.order("estado", { ascending: asc });
        const desde = (pagina - 1) * POR_PAGINA_TABLA;
        return q
          .order("nombre", { ascending: k.orden !== "nombre" || asc })
          .order("empresa_id")
          .range(desde, desde + POR_PAGINA_TABLA - 1);
      };
      const r = await paginaSegura(consultar, k.pagina);
      if (r.error) throw aDomainError(r.error);
      return { filas: (r.data ?? []).flatMap(aEmpresa), total: r.count ?? 0, pagina: r.pagina };
    },

    async obtenerEmpresa(id: string): Promise<DetalleEmpresa | null> {
      const [empresa, estado, pagos, membresias] = await Promise.all([
        db
          .from("empresas")
          .select(
            "id, nombre, razon_social, ruc, correo_contacto, logo_ruta, plan_id, estado, dias_gracia, zona_horaria, motivo_inactivacion",
          )
          .eq("id", id)
          .maybeSingle(),
        db
          .from("v_empresas_estado")
          .select("estado, fecha_inicio, fecha_fin, plan_id, cuentas")
          .eq("empresa_id", id)
          .maybeSingle(),
        db
          .from("pagos")
          .select("id, monto, moneda, referencia, creado_en, membresia_id")
          .eq("empresa_id", id)
          .order("creado_en", { ascending: false })
          .limit(50),
        db
          .from("membresias")
          .select("id, fecha_inicio, fecha_fin, plan_id, estado")
          .eq("empresa_id", id),
      ]);
      for (const r of [empresa, estado, pagos, membresias]) {
        if (r.error) throw aDomainError(r.error);
      }
      const e = empresa.data;
      if (!e) return null;

      const periodos = new Map(
        (membresias.data ?? []).map((m) => [
          m.id,
          { inicio: m.fecha_inicio, fin: m.fecha_fin },
        ]),
      );

      const planHoy = estado.data?.plan_id ?? e.plan_id;
      const hoy = hoyEn(e.zona_horaria);
      const proxima = (membresias.data ?? []).find(
        (m) =>
          m.estado === "VIGENTE" &&
          m.fecha_inicio > hoy &&
          m.plan_id !== planHoy,
      );

      return {
        id: e.id,
        nombre: e.nombre,
        ruc: e.ruc,
        planId: planHoy,
        proximoPlan: proxima
          ? { planId: proxima.plan_id, desde: proxima.fecha_inicio }
          : null,
        cuentas: estado.data?.cuentas ?? 0,
        activa: e.estado === "ACTIVA",
        razonSocial: e.razon_social,
        correoContacto: e.correo_contacto,
        tieneLogo: !!e.logo_ruta,
        zonaHoraria: e.zona_horaria,
        diasGracia: e.dias_gracia,
        motivoInactivacion: e.motivo_inactivacion,
        estado: aEstado(estado.data?.estado ?? null),
        fechaInicio: estado.data?.fecha_inicio ?? null,
        fechaFin: estado.data?.fecha_fin ?? null,
        pagos: (pagos.data ?? []).map((p) => ({
          id: p.id,
          monto: Number(p.monto),
          moneda: p.moneda,
          referencia: p.referencia,
          registradoEn: p.creado_en,
          periodo: p.membresia_id
            ? (periodos.get(p.membresia_id) ?? null)
            : null,
        })),
      };
    },
  };
}
