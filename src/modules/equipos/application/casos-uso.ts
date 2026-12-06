import {
  empresaDeTrabajo,
  exigirPermiso,
  leerConPermiso,
  type ActorEntrada,
} from "@/modules/identidad/application/acceso";
import type { Actor } from "@/shared/kernel/actor";
import { DomainError } from "@/shared/kernel/errors";
import { hoyEn } from "@/shared/kernel/fechas";
import { err, ok, type Result } from "@/shared/kernel/result";
import { validarLectura } from "../domain/horometro";
import type {
  CrearEquipoEntrada,
  EditarEquipoEntrada,
  LecturaEntrada,
  MovilizacionEntrada,
  ConsultaEquipos,
} from "./esquemas";
import type {
  EquipoFila,
  EquiposRepositorio,
  FichaEquipo,
  LectorEquipos,
  ListaEquipos,
} from "./repositorios";

export { sanearBusqueda } from "./esquemas";

// Activos e inactivos: la página filtra en el navegador.
export async function listarEquipos(
  actor: ActorEntrada,
  repos: { lector: LectorEquipos },
): Promise<Result<EquipoFila[]>> {
  const r = await leerConPermiso(actor, "leer", "flota", repos.lector.listar());
  return r.ok ? ok(r.value.datos) : r;
}

export async function listarEquiposPagina(
  actor: ActorEntrada,
  consulta: ConsultaEquipos,
  repos: { lector: LectorEquipos },
): Promise<Result<ListaEquipos>> {
  const r = await leerConPermiso(actor, "leer", "flota", repos.lector.pagina(consulta));
  return r.ok ? ok(r.value.datos) : r;
}

export async function verEquipo(
  actor: ActorEntrada,
  id: string,
  repos: { lector: LectorEquipos },
): Promise<Result<FichaEquipo | null>> {
  // RLS solo devuelve equipos de su empresa: otro id = null (no existe).
  const r = await leerConPermiso(
    actor,
    "leer",
    "flota",
    Promise.all([repos.lector.obtener(id), repos.lector.lecturas(id)]).then(
      ([equipo, lecturas]) => (equipo ? { equipo, lecturas } : null),
    ),
  );
  return r.ok ? ok(r.value.datos) : r;
}

export async function crearEquipo(
  actor: Actor | null,
  entrada: CrearEquipoEntrada,
  repos: { equipos: EquiposRepositorio },
): Promise<Result<{ id: string }>> {
  const permiso = exigirPermiso(actor, "crear", "flota");
  if (!permiso.ok) return permiso;
  const empresa = empresaDeTrabajo(permiso.value, null);
  if (!empresa.ok) return empresa;
  return repos.equipos.crear(empresa.value, entrada);
}

export async function editarEquipo(
  actor: Actor | null,
  entrada: EditarEquipoEntrada,
  repos: { equipos: EquiposRepositorio },
): Promise<Result<void>> {
  const permiso = exigirPermiso(actor, "editar", "flota");
  if (!permiso.ok) return permiso;
  const { id, version, ...datos } = entrada;
  return repos.equipos.actualizar(id, version, datos);
}

// Desmovilizar = baja: pasa a inactivos con su historial. No se borra.
export async function cambiarMovilizacion(
  actor: Actor | null,
  entrada: MovilizacionEntrada,
  repos: { equipos: EquiposRepositorio },
): Promise<Result<void>> {
  const permiso = exigirPermiso(actor, "dar_baja", "flota");
  if (!permiso.ok) return permiso;
  return repos.equipos.cambiarMovilizacion(entrada.id, entrada.estado);
}

// Lectura normal (sube o igual): planificador y supervisor. Corrección a la baja: solo planificador.
// El equipo se lee (con RLS) a la vez que se revisa el acceso; sin permiso se descarta antes de escribir.
export async function registrarLectura(
  actor: ActorEntrada,
  entrada: LecturaEntrada,
  repos: { equipos: EquiposRepositorio },
  ahora: Date = new Date(),
): Promise<Result<void>> {
  const r = await leerConPermiso(
    actor,
    entrada.esCorreccion ? "editar" : "crear",
    "horometro",
    repos.equipos.paraLectura(entrada.equipoId),
  );
  if (!r.ok) return r;
  const equipo = r.value.datos;
  if (!equipo.ok) return equipo;
  const e = equipo.value;
  if (e.empresaId !== r.value.empresaId) {
    return err(new DomainError("NOT_FOUND", "equipo de otra empresa"));
  }
  if (e.estadoMovilizacion === "DESMOVILIZADO") {
    return err(new DomainError("VALIDATION", "equipo desmovilizado"));
  }
  if (entrada.fecha > hoyEn(e.zonaHoraria, ahora)) {
    return err(new DomainError("VALIDATION", "fecha futura"));
  }
  const valida = validarLectura(
    e.horometroActual,
    entrada.valor,
    entrada.esCorreccion,
    entrada.motivo,
  );
  if (!valida.ok) return valida;

  return repos.equipos.insertarLectura({
    empresaId: e.empresaId,
    equipoId: e.id,
    valor: entrada.valor,
    fecha: entrada.fecha,
    esCorreccion: entrada.esCorreccion,
    motivo: entrada.esCorreccion ? entrada.motivo : null,
  });
}
