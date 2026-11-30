import "server-only";
import { lectorExcel } from "@/modules/equipos/infrastructure/excel-lector";
import {
  crearLectorTrabajos,
  crearTrabajosRepositorio,
} from "@/modules/trabajos/infrastructure/trabajos-repositorio";
import { createSupabaseServerClient } from "@/shared/supabase/server";
import type { ReposIntervenciones } from "../application/repositorios";
import {
  crearLectorIntervenciones,
  crearIntervencionesRepositorio,
} from "./intervenciones-repositorio";

// Con la sesión del usuario: RLS y las funciones de la base vuelven a revisar empresa, rol y estado.
export async function reposIntervenciones(): Promise<ReposIntervenciones> {
  const db = await createSupabaseServerClient();
  return {
    lector: crearLectorIntervenciones(db),
    intervenciones: crearIntervencionesRepositorio(db),
    trabajos: {
      lector: crearLectorTrabajos(db),
      trabajos: crearTrabajosRepositorio(db),
    },
    excel: lectorExcel,
  };
}
