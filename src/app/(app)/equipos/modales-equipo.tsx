"use client";

import type { EquipoDetalle } from "@/modules/equipos/application/repositorios";
import {
  ESTADOS_MOVILIZACION,
  ESTADOS_OPERATIVOS,
} from "@/modules/equipos/domain/equipo";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { equiposCache } from "@/modules/equipos/ui/equipos-cache";
import { boton, campo, etiqueta } from "@/shared/ui/estilos";
import { PieFormulario, useModal } from "@/shared/ui/formulario-modal";
import { erroresZod, useFormulario } from "@/shared/ui/use-formulario";
import {
  crearEquipoSchema,
  editarEquipoSchema,
  lecturaSchema,
} from "@/modules/equipos/application/esquemas";
import { IconoMas } from "@/shared/ui/iconos";
import { Campo } from "@/shared/ui/campo";
import { Modal } from "@/shared/ui/modal";
import {
  crearEquipoAction,
  editarEquipoAction,
  lecturaAction,
  movilizacionAction,
} from "./actions";

import type { Opcion } from "@/modules/equipos/application/repositorios";

const enlace = "text-sm font-semibold hover:underline";
const OTRA = "__otra__"; // nunca se envía: con «Otra» el select pierde su name

// Selector del catálogo con «Otra…»: envía el nombre y el servidor usa ese registro o lo crea.
// Las inactivas no se ofrecen, salvo la que ya tiene el equipo: así editar no la cambia sola.
function SelectorConOtra({
  id,
  label,
  lista,
  valor,
  vacio,
  ejemplo,
  error,
  opcional,
}: {
  id: string;
  label: string;
  lista: Opcion[];
  valor: string;
  vacio: string;
  ejemplo: string;
  error?: string;
  opcional?: boolean;
}) {
  const visibles = lista.filter((o) => o.activo || o.nombre === valor);
  // Un valor que no está en la lista (lo escrito en «Otra» y devuelto por un error) se reabre como «Otra».
  const [otra, setOtra] = useState(
    valor !== "" && !visibles.some((o) => o.nombre === valor),
  );
  return (
    <Campo id={id} label={label} opcional={opcional} error={error}>
      <div className="grid gap-2">
        <select
          id={id}
          name={otra ? undefined : id}
          defaultValue={otra ? OTRA : valor}
          onChange={(ev) => setOtra(ev.target.value === OTRA)}
          className={campo}
          aria-invalid={error && !otra ? true : undefined}
        >
          <option value="">{vacio}</option>
          {visibles.map((o) => (
            <option key={o.id} value={o.nombre}>
              {o.nombre}
              {o.activo ? "" : " (inactiva)"}
            </option>
          ))}
          <option value={OTRA}>Otra…</option>
        </select>
        {otra && (
          <div className="animar-aparecer rounded-xl border border-dashed border-border-strong bg-surface-2/60 p-3">
            <label htmlFor={`${id}-nueva`} className={etiqueta}>
              Nueva {label.toLowerCase()}
            </label>
            <input
              id={`${id}-nueva`}
              name={id}
              maxLength={80}
              defaultValue={
                visibles.some((o) => o.nombre === valor) ? "" : valor
              }
              placeholder={ejemplo}
              className={campo}
              aria-invalid={error ? true : undefined}
              aria-describedby={`${id}-nueva-ayuda`}
              autoFocus
            />
            <p id={`${id}-nueva-ayuda`} className="mt-1.5 text-xs text-muted">
              Se agrega al catálogo y queda disponible para otros equipos.
            </p>
          </div>
        )}
      </div>
    </Campo>
  );
}

// Mientras llegan las opciones del formulario: el botón se ve, pero aún no abre.
export function BotonCargando({ texto }: { texto: string }) {
  return (
    <span
      className={`${texto === "Nuevo equipo" ? boton.primario : boton.secundario} opacity-60`}
      aria-busy="true"
    >
      {texto === "Nuevo equipo" && <IconoMas width={18} height={18} />}
      {texto}
    </span>
  );
}

// Toda escritura de equipos deja viejas la lista, la ficha y las opciones (con «Otra…» se crean
// categorías o ubicaciones): se vuelven a pedir por detrás, sin re-pintar la página.
const INVALIDA = [equiposCache.todo];

// Botones con las opciones ya en caché (las precarga el servidor): van dentro de un <Suspense>
// con BotonCargando mientras llegan.
export function NuevoEquipo() {
  const { data } = useSuspenseQuery(equiposCache.opciones());
  return <ModalEquipo categorias={data.categorias} ubicaciones={data.ubicaciones} />;
}

export function EditarEquipo({ equipo }: { equipo: EquipoDetalle }) {
  const { data } = useSuspenseQuery(equiposCache.opciones());
  return (
    <ModalEquipo
      equipo={equipo}
      categorias={data.categorias}
      ubicaciones={data.ubicaciones}
    />
  );
}

// Crear (sin equipo) o editar (con equipo). El horómetro solo se pide al crear.
export function ModalEquipo({
  equipo,
  categorias,
  ubicaciones,
}: {
  equipo?: EquipoDetalle;
  categorias: Opcion[];
  ubicaciones: Opcion[];
}) {
  const m = useModal();
  return (
    <>
      {equipo ? (
        <button type="button" onClick={m.abrir} className={boton.secundario}>
          Editar datos
        </button>
      ) : (
        <button type="button" onClick={m.abrir} className={boton.primario}>
          <IconoMas width={18} height={18} />
          Nuevo equipo
        </button>
      )}
      <Modal
        abierto={m.abierto}
        onCerrar={m.cerrar}
        confirmarSalida
        titulo={equipo ? `Editar ${equipo.codigo}` : "Nuevo equipo"}
        descripcion={
          equipo
            ? "El horómetro no se cambia aquí: se registra con una lectura."
            : "El código no se repite en tu flota. Se guarda en mayúsculas y sin espacios."
        }
      >
        <FormEquipo
          key={m.vez}
          equipo={equipo}
          categorias={categorias}
          ubicaciones={ubicaciones}
          onCerrar={m.cerrar}
        />
      </Modal>
    </>
  );
}

function FormEquipo({
  equipo,
  categorias,
  ubicaciones,
  onCerrar,
}: {
  equipo?: EquipoDetalle;
  categorias: Opcion[];
  ubicaciones: Opcion[];
  onCerrar: () => void;
}) {
  const f = useFormulario({
    accion: equipo ? editarEquipoAction : crearEquipoAction,
    onListo: onCerrar,
    invalidar: INVALIDA,
    validar: (fd) =>
      erroresZod(
        equipo ? editarEquipoSchema : crearEquipoSchema,
        Object.fromEntries(fd),
      ),
  });
  const { estado, pendiente } = f;
  const v = estado.valores ?? {
    codigo: equipo?.codigo ?? "",
    categoria: equipo?.categoria ?? "",
    ubicacion: equipo?.ubicacion ?? "",
    marca: equipo?.marca ?? "",
    modelo: equipo?.modelo ?? "",
    numeroSerie: equipo?.numeroSerie ?? "",
    idExterno: equipo?.idExterno ?? "",
    estadoOperativo: equipo?.estadoOperativo ?? "OPERATIVO",
    estadoMovilizacion: equipo?.estadoMovilizacion ?? "MOVILIZADO",
    incluirEnEstatus: String(equipo?.incluirEnEstatus ?? true),
    horometroInicial: "0",
  };
  const e = f.errores;
  const inv = (k: string) => (e[k] ? true : undefined);
  const texto = (id: string, label: string, max = 80) => (
    <Campo id={id} label={label} opcional error={e[id]}>
      <input
        id={id}
        name={id}
        maxLength={max}
        defaultValue={v[id]}
        className={campo}
        aria-invalid={inv(id)}
      />
    </Campo>
  );
  return (
    <form {...f.form}>
      {equipo && (
        <>
          <input type="hidden" name="id" value={equipo.id} />
          <input type="hidden" name="version" value={equipo.version} />
        </>
      )}
      <div className="grid gap-5 p-6 sm:grid-cols-2">
        <Campo id="codigo" label="Código" error={e.codigo}>
          <input
            id="codigo"
            name="codigo"
            maxLength={40}
            defaultValue={v.codigo}
            placeholder="EQ-001"
            className={`${campo} font-mono uppercase`}
            aria-invalid={inv("codigo")}
          />
        </Campo>
        <SelectorConOtra
          id="categoria"
          label="Categoría"
          lista={categorias}
          valor={v.categoria}
          vacio="Elige…"
          ejemplo="Ej. Cargador frontal"
          error={e.categoria}
        />
        {texto("marca", "Marca")}
        {texto("modelo", "Modelo")}
        {texto("numeroSerie", "N.º de serie")}
        <SelectorConOtra
          id="ubicacion"
          label="Ubicación"
          lista={ubicaciones}
          valor={v.ubicacion}
          vacio="Sin ubicación"
          ejemplo="Ej. Mina Norte"
          error={e.ubicacion}
          opcional
        />
        <Campo
          id="estadoOperativo"
          label="Estado operativo"
          error={e.estadoOperativo}
        >
          <select
            id="estadoOperativo"
            name="estadoOperativo"
            defaultValue={v.estadoOperativo}
            className={campo}
          >
            {Object.entries(ESTADOS_OPERATIVOS).map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </select>
        </Campo>
        <Campo
          id="estadoMovilizacion"
          label="Movilización"
          error={e.estadoMovilizacion}
          ayuda="Para darlo de baja usa «Desmovilizar» en la ficha."
        >
          <select
            id="estadoMovilizacion"
            name="estadoMovilizacion"
            defaultValue={v.estadoMovilizacion}
            className={campo}
          >
            <option value="MOVILIZADO">
              {ESTADOS_MOVILIZACION.MOVILIZADO}
            </option>
            <option value="PENDIENTE">{ESTADOS_MOVILIZACION.PENDIENTE}</option>
          </select>
        </Campo>
        {texto("idExterno", "Código en otro sistema")}
        <Campo
          id="incluirEnEstatus"
          label="Estatus de equipos"
          error={e.incluirEnEstatus}
          ayuda="Si eliges «No», el equipo no entra al reporte diario de la flota."
        >
          <select
            id="incluirEnEstatus"
            name="incluirEnEstatus"
            defaultValue={v.incluirEnEstatus}
            className={campo}
          >
            <option value="true">Sí, entra al reporte diario</option>
            <option value="false">No, excluido del reporte</option>
          </select>
        </Campo>
        {!equipo && (
          <Campo
            id="horometroInicial"
            label="Horómetro inicial"
            error={e.horometroInicial}
            ayuda="Queda como primera lectura del historial."
          >
            <input
              id="horometroInicial"
              name="horometroInicial"
              inputMode="decimal"
              defaultValue={v.horometroInicial}
              className={`${campo} tabular-nums`}
              aria-invalid={inv("horometroInicial")}
            />
          </Campo>
        )}
      </div>
      <PieFormulario
        estado={estado}
        pendiente={pendiente}
        texto={equipo ? "Guardar cambios" : "Crear equipo"}
        onCerrar={onCerrar}
      />
    </form>
  );
}

// Lectura normal (sube o igual) o corrección a la baja con motivo.
export function ModalLectura({
  equipoId,
  actual,
  unidad,
  hoy,
  correccion,
}: {
  equipoId: string;
  actual: string;
  unidad: string;
  hoy: string;
  correccion?: boolean;
}) {
  const m = useModal();
  return (
    <>
      {correccion ? (
        <button
          type="button"
          onClick={m.abrir}
          className={`${enlace} text-bad`}
        >
          Corregir a la baja
        </button>
      ) : (
        <button type="button" onClick={m.abrir} className={boton.primario}>
          <IconoMas width={18} height={18} />
          Registrar lectura
        </button>
      )}
      <Modal
        abierto={m.abierto}
        onCerrar={m.cerrar}
        titulo={correccion ? "Corregir horómetro" : "Registrar lectura"}
        descripcion={
          correccion
            ? `Actual: ${actual} ${unidad}. Úsala solo si el horómetro está mal; queda registrada con tu motivo. Verifícalo en físico.`
            : `Actual: ${actual} ${unidad}. La lectura no puede ser menor.`
        }
      >
        <FormLectura
          key={m.vez}
          equipoId={equipoId}
          unidad={unidad}
          hoy={hoy}
          correccion={!!correccion}
          onCerrar={m.cerrar}
        />
      </Modal>
    </>
  );
}

function FormLectura({
  equipoId,
  unidad,
  hoy,
  correccion,
  onCerrar,
}: {
  equipoId: string;
  unidad: string;
  hoy: string;
  correccion: boolean;
  onCerrar: () => void;
}) {
  const f = useFormulario({
    accion: lecturaAction,
    onListo: onCerrar,
    invalidar: INVALIDA,
    validar: (fd) => erroresZod(lecturaSchema, Object.fromEntries(fd)),
  });
  const { estado, pendiente } = f;
  const v = estado.valores ?? { valor: "", fecha: hoy, motivo: "" };
  const e = f.errores;
  return (
    <form {...f.form}>
      <input type="hidden" name="equipoId" value={equipoId} />
      <input type="hidden" name="esCorreccion" value={String(correccion)} />
      <div className="grid gap-5 p-6 sm:grid-cols-2">
        <Campo id="valor" label={`Lectura (${unidad})`} error={e.valor}>
          <input
            id="valor"
            name="valor"
            inputMode="decimal"
            defaultValue={v.valor}
            className={`${campo} tabular-nums`}
            aria-invalid={e.valor ? true : undefined}
          />
        </Campo>
        <Campo id="fecha" label="Fecha" error={e.fecha}>
          <input
            id="fecha"
            name="fecha"
            type="date"
            max={hoy}
            defaultValue={v.fecha}
            className={`${campo} tabular-nums`}
            aria-invalid={e.fecha ? true : undefined}
          />
        </Campo>
        {correccion ? (
          <Campo id="motivo" label="Motivo" error={e.motivo} ancho>
            <textarea
              id="motivo"
              name="motivo"
              rows={3}
              maxLength={300}
              defaultValue={v.motivo}
              placeholder="Ej. se tecleó un cero de más en la lectura anterior."
              className={campo}
              aria-invalid={e.motivo ? true : undefined}
            />
          </Campo>
        ) : (
          <input type="hidden" name="motivo" value="" />
        )}
      </div>
      <PieFormulario
        estado={estado}
        pendiente={pendiente}
        texto={correccion ? "Registrar corrección" : "Registrar lectura"}
        peligro={correccion}
        onCerrar={onCerrar}
      />
    </form>
  );
}

// Desmovilizar (baja, pasa a inactivos) o volver a movilizar. Siempre con confirmación.
export function BotonMovilizacion({
  equipoId,
  codigo,
  desmovilizado,
}: {
  equipoId: string;
  codigo: string;
  desmovilizado: boolean;
}) {
  const m = useModal();
  return (
    <>
      <button
        type="button"
        onClick={m.abrir}
        className={
          desmovilizado ? boton.primario : `${boton.secundario} text-bad`
        }
      >
        {desmovilizado ? "Volver a movilizar" : "Desmovilizar"}
      </button>
      <Modal
        abierto={m.abierto}
        onCerrar={m.cerrar}
        titulo={desmovilizado ? "Volver a movilizar" : "Desmovilizar equipo"}
        descripcion={
          desmovilizado
            ? "Vuelve a la flota activa con su historial."
            : "Sale de la flota activa y pasa a inactivos. No se borra: conserva su historial."
        }
      >
        <FormMovilizacion
          key={m.vez}
          equipoId={equipoId}
          codigo={codigo}
          desmovilizado={desmovilizado}
          onCerrar={m.cerrar}
        />
      </Modal>
    </>
  );
}

function FormMovilizacion({
  equipoId,
  codigo,
  desmovilizado,
  onCerrar,
}: {
  equipoId: string;
  codigo: string;
  desmovilizado: boolean;
  onCerrar: () => void;
}) {
  const f = useFormulario({
    accion: movilizacionAction,
    onListo: onCerrar,
    invalidar: INVALIDA,
  });
  const { estado, pendiente } = f;
  return (
    <form {...f.form}>
      <input type="hidden" name="id" value={equipoId} />
      <input
        type="hidden"
        name="estado"
        value={desmovilizado ? "MOVILIZADO" : "DESMOVILIZADO"}
      />
      <p className="p-6 text-sm">
        ¿Seguro que quieres{" "}
        {desmovilizado ? "volver a movilizar" : "desmovilizar"}{" "}
        <strong className="font-mono font-semibold">{codigo}</strong>?
      </p>
      <PieFormulario
        estado={estado}
        pendiente={pendiente}
        texto={desmovilizado ? "Sí, movilizar" : "Sí, desmovilizar"}
        peligro={!desmovilizado}
        onCerrar={onCerrar}
      />
    </form>
  );
}
