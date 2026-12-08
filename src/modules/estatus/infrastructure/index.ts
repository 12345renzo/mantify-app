import "server-only";
import { createSupabaseServerClient } from "@/shared/supabase/server";
import type { ReposEstatus } from "../application/repositorios";
import { crearEstatusRepositorio, crearLectorEstatus } from "./estatus-repositorio";

// Con la sesión del usuario: RLS y las funciones de la base vuelven a revisar empresa y rol.
export async function reposEstatus(): Promise<ReposEstatus> {
  const db = await createSupabaseServerClient();
  return { lector: crearLectorEstatus(db), estatus: crearEstatusRepositorio(db) };
}
