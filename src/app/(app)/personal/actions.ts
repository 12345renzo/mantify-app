"use server";

import { z } from "zod";
import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { cambiarRolCuenta } from "@/modules/identidad/application/cambiar-rol-cuenta";
import { crearPersona } from "@/modules/identidad/application/crear-persona";
import { crearUsuario } from "@/modules/identidad/application/crear-usuario";
import { editarPersona } from "@/modules/identidad/application/editar-persona";
import { darDeBajaPersona } from "@/modules/identidad/application/dar-de-baja-persona";
import { desactivarCuenta } from "@/modules/identidad/application/desactivar-cuenta";
import {
  asignarPersonaSchema,
  CAMPOS_PERSONA,
  cambiarRolSchema,
  crearCuentaSchema,
  cuentaIdSchema,
  darBajaSchema,
  personaSchema,
  valoresDe,
} from "@/modules/identidad/application/esquemas";
import { reactivarPersona } from "@/modules/identidad/application/reactivar-persona";
import { reemplazarPersona } from "@/modules/identidad/application/reemplazar-persona";
import { restablecerClave } from "@/modules/identidad/application/restablecer-clave";
import { reposIdentidad } from "@/modules/identidad/infrastructure";
import { mensajeError } from "../mensajes";

export type EstadoIdentidad = {
  error?: string;
  exito?: string;
  // Éxito como aviso flotante (abajo a la derecha), igual en todos los módulos.
  aviso?: boolean;
  errores?: Record<string, string | undefined>;
  valores?: Record<string, string>;
  // Se devuelve una sola vez, a quien creó o reasignó la cuenta, para que la entregue.
  credenciales?: { correo: string; clave: string };
};

const primerError = (e: z.ZodError) =>
  Object.fromEntries(
    Object.entries(z.flattenError(e).fieldErrors).map(([k, v]) => [
      k,
      (v as string[] | undefined)?.[0],
    ]),
  );

// La base rechaza un cargo desactivado (lo demás ya lo revisó Zod).
const CARGO_INVALIDO =
  "Revisa los datos. Si el cargo está desactivado, actívalo en Catálogos y Cargos → Cargos o elige otro.";

const MENSAJES_CUENTA = {
  CONFLICT:
    "Ese correo ya tiene una cuenta, o la persona elegida ya tiene una.",
  LIMIT:
    "Llegaste al límite de cuentas de tu plan. Asigna una cuenta libre o desactiva una que no se use.",
  FORBIDDEN: "No puedes crear ni cambiar cuentas con ese rol.",
  VALIDATION: CARGO_INVALIDO,
} as const;

// Persona elegida (personaId) o persona nueva con los campos del formulario.
function leerPersona(fd: FormData, personaId: string | null) {
  if (personaId) return { ok: true as const, persona: null };
  const r = personaSchema.safeParse(valoresDe(fd, CAMPOS_PERSONA));
  return r.success
    ? { ok: true as const, persona: r.data }
    : { ok: false as const, errores: primerError(r.error) };
}

export async function crearPersonaAction(
  _previo: EstadoIdentidad,
  fd: FormData,
): Promise<EstadoIdentidad> {
  const valores = valoresDe(fd, CAMPOS_PERSONA);
  const datos = personaSchema.safeParse(valores);
  if (!datos.success) return { errores: primerError(datos.error), valores };

  const r = await crearPersona(
    await obtenerActor(),
    { empresaId: null, persona: datos.data },
    await reposIdentidad(),
  );
  if (!r.ok) {
    return {
      valores,
      error: mensajeError(r.error, {
        CONFLICT: "Ya hay una persona activa con ese documento.",
        VALIDATION: CARGO_INVALIDO,
      }),
    };
  }
  return { aviso: true, exito: "Persona registrada." };
}

export async function crearCuentaAction(
  _previo: EstadoIdentidad,
  fd: FormData,
): Promise<EstadoIdentidad> {
  const valores = valoresDe(fd, [
    "empresaId",
    "rol",
    "correo",
    "personaId",
    ...CAMPOS_PERSONA,
  ]);
  const cuenta = crearCuentaSchema.safeParse(valores);
  const persona = leerPersona(
    fd,
    cuenta.success ? cuenta.data.personaId : null,
  );
  if (!cuenta.success || !persona.ok) {
    return {
      valores,
      errores: {
        ...(cuenta.success ? {} : primerError(cuenta.error)),
        ...(persona.ok ? {} : persona.errores),
      },
    };
  }

  const r = await crearUsuario(
    await obtenerActor(),
    { ...cuenta.data, personaNueva: persona.persona },
    await reposIdentidad(),
  );
  if (!r.ok) return { valores, error: mensajeError(r.error, MENSAJES_CUENTA) };
  return {
    aviso: true,
    exito: "Cuenta creada.",
    credenciales: { correo: r.value.correo, clave: r.value.clave },
  };
}

export async function asignarPersonaAction(
  _previo: EstadoIdentidad,
  fd: FormData,
): Promise<EstadoIdentidad> {
  const valores = valoresDe(fd, [
    "cuentaId",
    "correo",
    "personaId",
    ...CAMPOS_PERSONA,
  ]);
  const cuenta = asignarPersonaSchema.safeParse(valores);
  if (cuenta.success && !cuenta.data.personaId) {
    return { valores, error: "Elige a una persona del personal." };
  }
  const persona = leerPersona(
    fd,
    cuenta.success ? cuenta.data.personaId : null,
  );
  if (!cuenta.success || !persona.ok) {
    return {
      valores,
      errores: {
        ...(cuenta.success ? {} : primerError(cuenta.error)),
        ...(persona.ok ? {} : persona.errores),
      },
    };
  }

  const r = await reemplazarPersona(
    await obtenerActor(),
    { ...cuenta.data, personaNueva: persona.persona },
    await reposIdentidad(),
  );
  if (!r.ok) return { valores, error: mensajeError(r.error, MENSAJES_CUENTA) };
  // La lista se vuelve a pedir al cerrar el modal (ModalCuenta), después de que se vea la clave.
  return { aviso: true, exito: "Cuenta asignada.", credenciales: r.value };
}

export async function darBajaAction(
  _previo: EstadoIdentidad,
  fd: FormData,
): Promise<EstadoIdentidad> {
  const datos = darBajaSchema.safeParse({ personaId: fd.get("personaId") });
  if (!datos.success) return { error: "Persona no válida." };
  const r = await darDeBajaPersona(
    await obtenerActor(),
    datos.data,
    await reposIdentidad(),
  );
  if (!r.ok) {
    return {
      error: mensajeError(r.error, {
        FORBIDDEN: "No puedes dar de baja a esta persona.",
        CONFLICT: "Esta persona ya está de baja.",
      }),
    };
  }
  return {
    aviso: true,
    exito: "Persona dada de baja. Su cuenta quedó libre y sin acceso.",
  };
}

export async function reactivarAction(
  _previo: EstadoIdentidad,
  fd: FormData,
): Promise<EstadoIdentidad> {
  const datos = darBajaSchema.safeParse({ personaId: fd.get("personaId") });
  if (!datos.success) return { error: "Persona no válida." };
  const r = await reactivarPersona(
    await obtenerActor(),
    datos.data,
    await reposIdentidad(),
  );
  if (!r.ok) {
    return {
      error: mensajeError(r.error, {
        FORBIDDEN: "No puedes reactivar a esta persona.",
        CONFLICT:
          "No se pudo: la persona ya está activa o su documento lo usa otra persona activa.",
      }),
    };
  }
  return { aviso: true, exito: "Persona de vuelta en la cuadrilla." };
}

export async function editarPersonaAction(
  _previo: EstadoIdentidad,
  fd: FormData,
): Promise<EstadoIdentidad> {
  const valores = valoresDe(fd, CAMPOS_PERSONA);
  const id = darBajaSchema.safeParse({ personaId: fd.get("personaId") });
  const datos = personaSchema.safeParse(valores);
  if (!id.success) return { valores, error: "Persona no válida." };
  if (!datos.success) return { errores: primerError(datos.error), valores };

  const r = await editarPersona(
    await obtenerActor(),
    { personaId: id.data.personaId, persona: datos.data },
    await reposIdentidad(),
  );
  if (!r.ok) {
    return {
      valores,
      error: mensajeError(r.error, {
        CONFLICT: "Ya hay una persona activa con ese documento.",
        VALIDATION: CARGO_INVALIDO,
        FORBIDDEN: "No puedes editar a esta persona.",
      }),
    };
  }
  return { aviso: true, exito: "Datos guardados." };
}

export async function cambiarRolAction(
  _previo: EstadoIdentidad,
  fd: FormData,
): Promise<EstadoIdentidad> {
  const datos = cambiarRolSchema.safeParse({
    cuentaId: fd.get("cuentaId"),
    rol: fd.get("rol"),
  });
  if (!datos.success) return { error: "Elige un rol válido." };
  const r = await cambiarRolCuenta(
    await obtenerActor(),
    datos.data,
    await reposIdentidad(),
  );
  if (!r.ok) {
    return {
      error: mensajeError(r.error, {
        FORBIDDEN: "No puedes cambiar el rol de esta cuenta.",
        CONFLICT: "La cuenta ya tiene ese rol.",
      }),
    };
  }
  return { aviso: true, exito: "Rol actualizado." };
}

export async function desactivarCuentaAction(
  _previo: EstadoIdentidad,
  fd: FormData,
): Promise<EstadoIdentidad> {
  const datos = cuentaIdSchema.safeParse({ cuentaId: fd.get("cuentaId") });
  if (!datos.success) return { error: "Cuenta no válida." };
  const r = await desactivarCuenta(
    await obtenerActor(),
    datos.data,
    await reposIdentidad(),
  );
  if (!r.ok) {
    return {
      error: mensajeError(r.error, {
        FORBIDDEN: "No puedes desactivar esta cuenta.",
        CONFLICT: "La cuenta ya está inactiva.",
        NOT_FOUND: "La cuenta ya está inactiva o no existe. Recarga la página.",
      }),
    };
  }
  return { aviso: true, exito: "Cuenta desactivada. Su persona quedó libre." };
}

// Clave nueva para otra cuenta. Se devuelve una sola vez, a quien la pidió, para que la entregue.
export async function restablecerClaveAction(
  _previo: EstadoIdentidad,
  fd: FormData,
): Promise<EstadoIdentidad> {
  const datos = cuentaIdSchema.safeParse({ cuentaId: fd.get("cuentaId") });
  if (!datos.success) return { error: "Cuenta no válida." };
  const r = await restablecerClave(
    await obtenerActor(),
    datos.data,
    await reposIdentidad(),
  );
  if (!r.ok) {
    return {
      error: mensajeError(r.error, {
        FORBIDDEN: "No puedes cambiar la contraseña de esta cuenta.",
        CONFLICT: "La cuenta ya no tiene acceso. Recarga la página.",
      }),
    };
  }
  return { exito: "Contraseña restablecida.", credenciales: r.value };
}
