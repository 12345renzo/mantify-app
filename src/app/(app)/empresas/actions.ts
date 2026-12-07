"use server";

import sharp from "sharp";
import { z } from "zod";
import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { darDeBajaEmpresa } from "@/modules/plataforma/application/dar-de-baja-empresa";
import { editarEmpresa } from "@/modules/plataforma/application/editar-empresa";
import { renovarEmpresa } from "@/modules/plataforma/application/renovar-empresa";
import { crearEmpresa } from "@/modules/plataforma/application/crear-empresa";
import {
  CAMPOS_EMPRESA,
  darDeBajaSchema,
  crearEmpresaSchema,
  editarEmpresaSchema,
  renovarEmpresaSchema,
} from "@/modules/plataforma/application/esquemas";
import { reposPlataforma } from "@/modules/plataforma/infrastructure";
import { rutaLogo } from "@/shared/kernel/logo-empresa";
import { createSupabaseServerClient } from "@/shared/supabase/server";
import { formatoFecha } from "@/shared/ui/formato";
import { mensajeError } from "../mensajes";

export type EstadoFormulario = {
  error?: string;
  exito?: string;
  ir?: string;
  aviso?: boolean;
  errores?: Record<string, string | undefined>;
  valores?: Record<string, string>;
};

const primerError = (e: z.ZodError) =>
  Object.fromEntries(
    Object.entries(z.flattenError(e).fieldErrors).map(([k, v]) => [
      k,
      (v as string[] | undefined)?.[0],
    ]),
  );

const valoresDe = (fd: FormData, campos: string[]) =>
  Object.fromEntries(campos.map((c) => [c, String(fd.get(c) ?? "")]));

// Valida datos y logo antes de crear (el logo no se sube si algo falla); después sube el logo, si vino.
export async function crearEmpresaAction(
  _previo: EstadoFormulario,
  fd: FormData,
): Promise<EstadoFormulario> {
  const valores = valoresDe(fd, CAMPOS_EMPRESA);
  const datos = crearEmpresaSchema.safeParse(valores);
  const logo = await leerLogo(fd);
  if (!datos.success || !logo.ok) {
    return {
      errores: {
        ...(datos.success ? {} : primerError(datos.error)),
        ...(logo.ok ? {} : { logo: logo.error }),
      },
      valores,
    };
  }

  const repos = await reposPlataforma();
  const r = await crearEmpresa(await obtenerActor(), datos.data, repos);
  if (!r.ok) {
    return {
      valores,
      error: mensajeError(r.error, {
        CONFLICT: "Ya existe una empresa con ese RUC.",
      }),
      errores:
        r.error.code === "CONFLICT"
          ? { ruc: "Este RUC ya está registrado." }
          : undefined,
    };
  }
  const conLogo = !logo.bytes || (await guardarLogo(r.value.id, logo.bytes));
  return {
    exito: conLogo
      ? "Empresa creada. Su plan corre desde hoy."
      : "Empresa creada, pero el logo no se pudo guardar. Súbelo desde «Editar».",
    aviso: true,
    ir: `/empresas/${r.value.id}`,
  };
}

export async function darDeBajaAction(
  _previo: EstadoFormulario,
  fd: FormData,
): Promise<EstadoFormulario> {
  const datos = darDeBajaSchema.safeParse(valoresDe(fd, ["empresaId"]));
  if (!datos.success) return { error: "Acción no válida." };

  const r = await darDeBajaEmpresa(
    await obtenerActor(),
    datos.data,
    await reposPlataforma(),
  );
  if (!r.ok) {
    return {
      error: mensajeError(r.error, {
        CONFLICT: "La empresa ya está de baja. Recarga la página.",
      }),
    };
  }
  return { exito: "Empresa dada de baja.", aviso: true };
}

export async function editarEmpresaAction(
  _previo: EstadoFormulario,
  fd: FormData,
): Promise<EstadoFormulario> {
  const valores = valoresDe(fd, [
    "empresaId",
    ...CAMPOS_EMPRESA.filter((c) => c !== "planId"),
  ]);
  const datos = editarEmpresaSchema.safeParse(valores);
  const logo = await leerLogo(fd);
  if (!datos.success || !logo.ok) {
    return {
      errores: {
        ...(datos.success ? {} : primerError(datos.error)),
        ...(logo.ok ? {} : { logo: logo.error }),
      },
      valores,
    };
  }

  // Datos y logo ya validados: se guardan a la vez (el permiso del logo lo vuelve a exigir la base).
  const [actor, repos] = await Promise.all([obtenerActor(), reposPlataforma()]);
  const [r, logoOk] = await Promise.all([
    editarEmpresa(actor, datos.data, repos),
    logo.bytes && actor?.rol === "SUPERADMIN"
      ? guardarLogo(datos.data.empresaId, logo.bytes)
      : null,
  ]);
  if (!r.ok) {
    return {
      valores,
      error: mensajeError(r.error, {
        CONFLICT: `Ya existe una empresa con ese RUC.${logoOk ? " El logo sí se guardó." : ""}`,
      }),
      errores:
        r.error.code === "CONFLICT"
          ? { ruc: "Este RUC ya está registrado." }
          : undefined,
    };
  }
  if (logoOk === false) {
    return {
      error: "Los datos se guardaron, pero el logo no. Inténtalo de nuevo.",
    };
  }
  return { exito: "Datos guardados correctamente.", aviso: true };
}

export async function renovarEmpresaAction(
  _previo: EstadoFormulario,
  fd: FormData,
): Promise<EstadoFormulario> {
  const valores = valoresDe(fd, ["empresaId", "planId", "referencia"]);
  const datos = renovarEmpresaSchema.safeParse(valores);
  if (!datos.success) return { errores: primerError(datos.error), valores };

  const r = await renovarEmpresa(
    await obtenerActor(),
    datos.data,
    await reposPlataforma(),
  );
  if (!r.ok) {
    return {
      valores,
      error: mensajeError(r.error, {
        CONFLICT:
          "El plan todavía no está por vencer o ya hay una membresía para ese periodo. Recarga la página.",
        LIMIT: "La empresa tiene más cuentas de las que permite ese plan.",
        ...(r.error.message === "demo_solo_alta" && {
          VALIDATION: "La Demo solo se elige al crear la empresa. Elige Estándar o Pro.",
        }),
      }),
    };
  }
  return {
    aviso: true,
    exito: `Empresa renovada. Cubre del ${formatoFecha(r.value.inicio)} al ${formatoFecha(r.value.fin)}.`,
  };
}

const MAX_LOGO = 1024 * 1024;

// Logo de la empresa (encabezado del PDF F-40): opcional en Nueva y Editar. Vacío = no se cambia.
// El navegador ya lo achica; aquí se normaliza siempre a WebP de hasta 600 px (Safari puede mandar JPEG
// si no sabe hacer WebP). Lo que sharp no puede leer no es una imagen válida.
async function leerLogo(
  fd: FormData,
): Promise<{ ok: true; bytes: Uint8Array | null } | { ok: false; error: string }> {
  const logo = fd.get("logo");
  if (!(logo instanceof File) || logo.size === 0) return { ok: true, bytes: null };
  if (logo.size > MAX_LOGO) return { ok: false, error: "La imagen pasa de 1 MB." };
  try {
    const webp = await sharp(new Uint8Array(await logo.arrayBuffer()))
      .resize(600, 600, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 90 })
      .toBuffer();
    return { ok: true, bytes: new Uint8Array(webp) };
  } catch {
    return { ok: false, error: "La imagen no es válida. Prueba con PNG o JPG." };
  }
}

// Solo el superadmin llega aquí (lo exigen el caso de uso, las políticas del bucket y las de empresas).
async function guardarLogo(empresaId: string, bytes: Uint8Array): Promise<boolean> {
  const db = await createSupabaseServerClient();
  const ruta = rutaLogo(empresaId);
  // Reemplaza el anterior en un solo viaje (política archivos_logo_superadmin_actualizar).
  const [subida, fila] = await Promise.all([
    db.storage
      .from("archivos")
      .upload(ruta, bytes, { contentType: "image/webp", upsert: true }),
    db.from("empresas").update({ logo_ruta: ruta }).eq("id", empresaId),
  ]);
  return !subida.error && !fila.error;
}
