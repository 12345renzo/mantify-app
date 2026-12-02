"use client";

import { useRouter } from "next/navigation";
import { useActionState, type ReactNode } from "react";
import { COLUMNAS_PLANTILLA } from "@/modules/equipos/domain/importacion";
import { boton, campo } from "@/shared/ui/estilos";
import { avisar } from "@/shared/ui/avisos";
import { IconoDescargar } from "@/shared/ui/iconos";
import { useModal } from "@/shared/ui/formulario-modal";
import { Modal } from "@/shared/ui/modal";
import { importarAction, type EstadoImportacion } from "./actions";

export function ModalImportar() {
  const router = useRouter();
  const m = useModal();
  const cerrar = () => {
    m.cerrar();
    router.refresh();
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
        descripcion="Crea los equipos nuevos y actualiza los existentes por código. Las filas con error se informan sin detener el resto."
      >
        <FormImportar key={m.vez} onCerrar={cerrar} />
      </Modal>
    </>
  );
}

function FormImportar({ onCerrar }: { onCerrar: () => void }) {
  const [estado, enviar, pendiente] = useActionState<
    EstadoImportacion,
    FormData
  >(importarAction, {});

  if (estado.resumen) {
    const { creados, actualizados, errores } = estado.resumen;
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
        {errores.length > 0 && (
          <div className="max-h-64 overflow-y-auto rounded-lg border border-bad/30">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-bad-soft text-left">
                <tr>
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
                  <tr key={`${e.fila}-${e.motivo}`}>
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
    <form action={enviar}>
      <ol className="flex flex-col gap-5 p-6">
        <Paso n={1} titulo="Descarga el formato">
          <p className="mb-3 text-sm text-muted">
            Un Excel con las columnas listas y, en otras hojas, las categorías y
            ubicaciones de tu empresa para copiar sus nombres.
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
        <Paso n={2} titulo="Llena la hoja «Equipos»">
          <p className="text-sm text-muted">
            Una fila por equipo, sin cambiar la primera fila.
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
            aria-invalid={estado.error ? true : undefined}
            aria-describedby={estado.error ? "archivo-error" : undefined}
            className={`${campo} file:mr-3 file:rounded-md file:border-0 file:bg-surface-2 file:px-3 file:py-1 file:text-sm file:font-medium`}
          />
          {estado.error && (
            <p
              id="archivo-error"
              className="mt-1.5 text-sm text-bad"
              aria-live="polite"
            >
              {estado.error}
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

function Paso({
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
