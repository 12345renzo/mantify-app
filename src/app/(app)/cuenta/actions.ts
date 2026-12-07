"use server";

import { z } from "zod";
import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { cambiarClave } from "@/modules/identidad/application/cambiar-clave";
import { guardarCodigos } from "@/modules/identidad/application/guardar-codigos";
import {
  cambiarClaveSchema,
  codigosSchema,
  valoresDe,
} from "@/modules/identidad/application/esquemas";
import { CAMPOS_CODIGOS } from "@/modules/identidad/domain/codigos-operaciones";
import { reposIdentidad } from "@/modules/identidad/infrastructure";
import { mensajeError } from "../mensajes";

export type EstadoClave = {
  error?: string;
  exito?: string;
  errores?: Record<string, string | undefined>;
};

export async function cambiarClaveAction(
  _previo: EstadoClave,
  fd: FormData,
): Promise<EstadoClave> {
  const datos = cambiarClaveSchema.safeParse({
    nueva: fd.get("nueva") ?? "",
    repetir: fd.get("repetir") ?? "",
  });
  if (!datos.success) {
    return {
      errores: Object.fromEntries(
        Object.entries(z.flattenError(datos.error).fieldErrors).map(
          ([k, v]) => [k, (v as string[] | undefined)?.[0]],
        ),
      ),
    };
  }
  const r = await cambiarClave(
    await obtenerActor(),
    datos.data,
    await reposIdentidad(),
  );
  if (!r.ok) {
    return {
      error: mensajeError(r.error, {
        VALIDATION:
          "Esa contraseña es muy débil. Usa una más larga o menos común.",
      }),
    };
  }
  return { exito: "Contraseña actualizada." };
}

export type EstadoCodigos = {
  error?: string;
  exito?: string;
  aviso?: boolean;
  errores?: Record<string, string | undefined>;
};

// Códigos de operaciones de la empresa (solo el planificador). Mismo esquema que el formulario.
export async function guardarCodigosAction(
  _previo: EstadoCodigos,
  fd: FormData,
): Promise<EstadoCodigos> {
  const datos = codigosSchema.safeParse(valoresDe(fd, CAMPOS_CODIGOS));
  if (!datos.success) {
    return {
      errores: Object.fromEntries(
        Object.entries(z.flattenError(datos.error).fieldErrors).map(
          ([k, v]) => [k, (v as string[] | undefined)?.[0]],
        ),
      ),
    };
  }
  const r = await guardarCodigos(
    await obtenerActor(),
    datos.data,
    await reposIdentidad(),
  );
  if (!r.ok) {
    return {
      error: mensajeError(r.error, {
        FORBIDDEN: "Solo el planificador carga los códigos de la empresa.",
        VALIDATION: "Revisa los códigos: hay alguno que no es válido.",
      }),
    };
  }
  return { aviso: true, exito: "Códigos guardados." };
}
