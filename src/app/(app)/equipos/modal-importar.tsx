"use client";

import { useQueryClient } from "@tanstack/react-query";
import type { ReactNode } from "react";
import {
  COLUMNAS_PLANTILLA,
  LIMITES_IMPORTACION,
} from "@/modules/equipos/domain/importacion";
import { boton, campo } from "@/shared/ui/estilos";
import { avisar } from "@/shared/ui/avisos";
import { IconoDescargar } from "@/shared/ui/iconos";
import { useModal } from "@/shared/ui/formulario-modal";
import { useFormulario } from "@/shared/ui/use-formulario";
import { Modal } from "@/shared/ui/modal";
import { equiposCache } from "@/modules/equipos/ui/equipos-cache";
import { catalogosCache } from "@/modules/catalogos/ui/catalogos-cache";
import { importarAction, type EstadoImportacion } from "./actions";

export function ModalImportar() {
  const cache = useQueryClient();
  const m = useModal();
  // Al cerrar (haya importado o no) se vuelve a pedir la flota, sus opciones y los catálogos: la
  // importación puede haber creado equipos, categorías y ubicaciones.
  const cerrar = () => {
    m.cerrar();
    void cache.invalidateQueries({ queryKey: equiposCache.todo });
    void cache.invalidateQueries({ queryKey: catalogosCache.todo });
  };
  return (
    <>
      <button type="button" onClick={m.abrir} className={boton.secundario}>
        Importar Excel
      </button>
      <Modal
        abierto={m.abierto}
        onCerrar={cerrar}
        titulo="Importar equipos desde Excel"
        descripcion="Guarda las categorías y ubicaciones nuevas, crea los equipos nuevos y actualiza los existentes por código. Las filas con error se informan sin detener el resto."
      >
        <FormImportar key={m.vez} onCerrar={cerrar} />
      </Modal>
    </>
  );
}

function FormImportar({ onCerrar }: { onCerrar: () => void }) {
  const f = useFormulario<EstadoImportacion>({
    accion: importarAction,
    onListo: onCerrar,
    validar: (fd) => {
      const a = fd.get("archivo");
      if (!(a instanceof File) || a.size === 0) {
        return { archivo: "Elige el archivo .xlsx que llenaste." };
      }
      if (!a.name.toLowerCase().endsWith(".xlsx")) {
        return { archivo: "El archivo debe ser un Excel .xlsx." };
      }
      if (a.size > LIMITES_IMPORTACION.bytes) {
        return { archivo: "El archivo pesa más de 2 MB. Divídelo en varios." };
      }
      return {};
    },
  });
  const { estado, pendiente } = f;
  const error = f.errores.archivo ?? estado.error;

  if (estado.resumen) {
    const {
      creados,
      actualizados,
      errores,
      categoriasCreadas,
      ubicacionesCreadas,
    } = estado.resumen;
    return (
      <div className="flex flex-col gap-4 p-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <Cifra valor={creados} texto="creados" color="text-ok" />
          <Cifra
            valor={actualizados}
            texto="actualizados"
            color="text-primary"
          />
          <Cifra
            valor={errores.length}
            texto="con error"
            color={errores.length ? "text-bad" : "text-muted"}
          />
        </div>
        <Nuevas titulo="Categorías nuevas" nombres={categoriasCreadas} />
        <Nuevas titulo="Ubicaciones nuevas" nombres={ubicacionesCreadas} />
        {errores.length > 0 && (
          <div className="max-h-64 overflow-y-auto rounded-lg border border-bad/30">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-bad-soft text-left">
                <tr>
                  <th className="px-4 py-2 text-xs font-semibold text-bad">
                    Hoja
                  </th>
                  <th className="px-4 py-2 text-xs font-semibold text-bad">
                    Fila
                  </th>
                  <th className="px-4 py-2 text-xs font-semibold text-bad">
                    Motivo
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {errores.map((e) => (
                  <tr key={`${e.hoja}-${e.fila}-${e.motivo}`}>
                    <td className="px-4 py-2">{e.hoja}</td>
                    <td className="px-4 py-2 font-mono tabular-nums">
                      {e.fila}
                    </td>
                    <td className="px-4 py-2">{e.motivo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            avisar(
              `Importación terminada: ${creados} creados, ${actualizados} actualizados${errores.length ? `, ${errores.length} con error` : ""}.`,
            );
            onCerrar();
          }}
          className={`${boton.primario} self-end`}
        >
          Listo
        </button>
      </div>
    );
  }

  return (
    <form {...f.form}>
      <ol className="flex flex-col gap-5 p-6">
        <Paso n={1} titulo="Descarga el formato">
          <p className="mb-3 text-sm text-muted">
            Un Excel con las instrucciones, las categorías y ubicaciones de tu
            empresa (ahí puedes agregar nuevas) y la hoja «Equipos» con listas
            para elegir.
          </p>
          <a
            href="/api/equipos/plantilla"
            download
            className={`${boton.secundario} inline-flex`}
          >
            <IconoDescargar width={18} height={18} />
            Descargar formato
          </a>
        </Paso>
        <Paso n={2} titulo="Llénalo">
          <p className="text-sm text-muted">
            Agrega al final de «Categorías» y «Ubicaciones» las que falten y
            luego llena «Equipos»: una fila por equipo, sin cambiar la primera
            fila.
          </p>
          <details className="group mt-2 text-sm">
            <summary className="cursor-pointer font-medium text-primary select-none">
              Qué va en cada columna
            </summary>
            <dl className="mt-2 grid gap-x-4 gap-y-1.5 rounded-lg bg-surface-2 p-3 sm:grid-cols-[auto_1fr]">
              {COLUMNAS_PLANTILLA.map(([col, ayuda]) => (
                <div key={col} className="contents">
                  <dt className="font-mono text-xs font-semibold">{col}</dt>
                  <dd className="text-muted">{ayuda}</dd>
                </div>
              ))}
            </dl>
          </details>
        </Paso>
        <Paso n={3} titulo="Súbelo">
          <label htmlFor="archivo" className="mb-1.5 block text-sm text-muted">
            Archivo .xlsx (máx. 2 MB, 1000 equipos)
          </label>
          <input
            id="archivo"
            name="archivo"
            type="file"
            required
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "archivo-error" : undefined}
            className={`${campo} file:mr-3 file:rounded-md file:border-0 file:bg-surface-2 file:px-3 file:py-1 file:text-sm file:font-medium`}
          />
          {error && (
            <p
              id="archivo-error"
              data-error
              className="mt-1.5 text-sm text-bad"
              aria-live="polite"
            >
              {error}
            </p>
          )}
        </Paso>
      </ol>
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border px-6 py-4">
        <button type="button" onClick={onCerrar} className={boton.secundario}>
          Cancelar
        </button>
        <button type="submit" disabled={pendiente} className={boton.primario}>
          {pendiente ? "Importando…" : "Importar"}
        </button>
      </div>
    </form>
  );
}

function Nuevas({ titulo, nombres }: { titulo: string; nombres: string[] }) {
  if (nombres.length === 0) return null;
  return (
    <p className="text-sm">
      <span className="font-semibold">{titulo}:</span>{" "}
      <span className="text-muted">{nombres.join(", ")}</span>
    </p>
  );
}

function Cifra({
  valor,
  texto,
  color,
}: {
  valor: number;
  texto: string;
  color: string;
}) {
  return (
    <div className="rounded-lg border border-border p-4 text-center">
      <p className={`font-mono text-2xl font-semibold tabular-nums ${color}`}>
        {valor}
      </p>
      <p className="text-sm text-muted">{texto}</p>
    </div>
  );
}

export function Paso({
  n,
  titulo,
  children,
}: {
  n: number;
  titulo: string;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-3">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary-soft font-mono text-sm font-semibold text-primary">
        {n}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="mb-1 text-sm font-semibold">{titulo}</p>
        {children}
      </div>
    </li>
  );
}
