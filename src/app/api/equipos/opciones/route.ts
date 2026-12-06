import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { exigirPermiso } from "@/modules/identidad/application/acceso";
import { responderJson } from "../../responder";
import { opcionesEquipo } from "../../../(app)/equipos/opciones";

// Catálogos del formulario de equipo (equiposCache.opciones): solo para quien crea o edita la flota,
// igual que en la página, donde solo a ese rol se le muestran los formularios.
export async function GET() {
  const actor = obtenerActor();
  const [a, r] = await Promise.all([actor, opcionesEquipo(actor)]);
  const crea = exigirPermiso(a, "crear", "flota");
  const permiso = crea.ok ? crea : exigirPermiso(a, "editar", "flota");
  return responderJson(permiso.ok ? r : permiso);
}
