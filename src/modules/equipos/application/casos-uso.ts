import {
  empresaDeTrabajo,
  exigirPermiso,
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
} from "./esquemas";
import type {
  EquipoDetalle,
  EquipoFila,
  EquiposRepositorio,
  LectorEquipos,
  Lectura,
} from "./repositorios";

// Solo letras, números, espacio y . _ / - : el texto va dentro de un filtro de PostgREST.
export function sanearBusqueda(texto: string | undefined): string | null {
  const t = (texto ?? "")
    .replace(/[^\p{L}\p{N} ._/-]/gu, "")
    .trim()
    .slice(0, 40);
  return t || null;
}

// La lectura sale a la vez que el acceso (un viaje menos): RLS ya la limita a la empresa del
// usuario y solo se devuelve si el permiso pasa. Por eso acepta el actor como promesa.
async function leerConPermiso<T>(
  actor: Actor | null | Promise<Actor | null>,
  lectura: Promise<T>,
): Promise<Result<T>> {
  lectura.catch(() => {}); // si el permiso falla, su error no queda sin atender
  const permiso = exigirPermiso(await actor, "leer", "flota");
  if (!permiso.ok) return permiso;
  const empresa = empresaDeTrabajo(permiso.value, null);
  if (!empresa.ok) return empresa;
  return ok(await lectura);
}

// Activos e inactivos: la página filtra en el navegador.
export async function listarEquipos(
  actor: Actor | null | Promise<Actor | null>,
  repos: { lector: LectorEquipos },
): Promise<Result<EquipoFila[]>> {
  return leerConPermiso(actor, repos.lector.listar());
}

export async function verEquipo(
  actor: Actor | null | Promise<Actor | null>,
  id: string,
  repos: { lector: LectorEquipos },
): Promise<Result<{ equipo: EquipoDetalle; lecturas: Lectura[] } | null>> {
  // RLS solo devuelve equipos de su empresa: otro id = null (no existe).
  return leerConPermiso(
    actor,
    Promise.all([repos.lector.obtener(id), repos.lector.lecturas(id)]).then(
      ([equipo, lecturas]) => (equipo ? { equipo, lecturas } : null),
    ),
  );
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
export async function registrarLectura(
  actor: Actor | null,
  entrada: LecturaEntrada,
  repos: { equipos: EquiposRepositorio },
  ahora: Date = new Date(),
): Promise<Result<void>> {
  const permiso = exigirPermiso(
    actor,
    entrada.esCorreccion ? "editar" : "crear",
    "horometro",
  );
  if (!permiso.ok) return permiso;
  const empresa = empresaDeTrabajo(permiso.value, null);
  if (!empresa.ok) return empresa;

  const equipo = await repos.equipos.paraLectura(entrada.equipoId);
  if (!equipo.ok) return equipo;
  const e = equipo.value;
  if (e.empresaId !== empresa.value) {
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
