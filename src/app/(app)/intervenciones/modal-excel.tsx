"use client";

import { useState } from "react";
import type { FechaISO } from "@/shared/kernel/fechas";
import { Campo } from "@/shared/ui/campo";
import { boton, campo } from "@/shared/ui/estilos";
import { Modal } from "@/shared/ui/modal";

// Primer año con registros en Mantify; los siguientes aparecen solos al llegar el año.
const PRIMER_ANIO = 2026;
const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const MENSAJE: Record<number, string> = {
  400: "Elige un año y un mes válidos.",
  401: "Tu sesión terminó. Vuelve a ingresar.",
  403: "No tienes permiso para descargar este reporte.",
};

// Excel mensual de intervenciones: elige año y mes (solo hasta hoy) y lo descarga sin salir de la página.
export function ModalExcel({ hoy }: { hoy: FechaISO }) {
  const [abierto, setAbierto] = useState(false);
  const [anio, setAnio] = useState("");
  const [mes, setMes] = useState("");
  const [pendiente, setPendiente] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const anioActual = Number(hoy.slice(0, 4));
  const mesActual = Number(hoy.slice(5, 7));
  const anios = Array.from(
    { length: anioActual - PRIMER_ANIO + 1 },
    (_, i) => anioActual - i,
  );
  // El año en curso solo llega hasta el mes de hoy.
  const meses = MESES.slice(
    0,
    Number(anio) === anioActual ? mesActual : anio ? 12 : 0,
  );

  function abrir() {
    setAnio("");
    setMes("");
    setError(null);
    setAbierto(true);
  }

  async function generar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPendiente(true);
    setError(null);
    try {
      const periodo = `${anio}-${mes.padStart(2, "0")}`;
      const r = await fetch(`/api/intervenciones/mensual?mes=${periodo}`);
      if (!r.ok) {
        setError(MENSAJE[r.status] ?? "No se pudo generar el Excel.");
        return;
      }
      const nombre =
        /filename="([^"]+)"/.exec(
          r.headers.get("content-disposition") ?? "",
        )?.[1] ?? `intervenciones-${periodo}.xlsx`;
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = nombre;
      a.click();
      URL.revokeObjectURL(url);
      setAbierto(false);
    } catch {
      setError("No se pudo generar el Excel.");
    } finally {
      setPendiente(false);
    }
  }

  return (
    <>
      <button type="button" onClick={abrir} className={boton.secundario}>
        Excel
      </button>
      <Modal
        abierto={abierto}
        onCerrar={() => setAbierto(false)}
        titulo="Reporte en Excel"
        descripcion="Intervenciones cerradas del mes, con el formato del formulario."
      >
        <form onSubmit={generar}>
          <div className="grid gap-4 p-6 sm:grid-cols-2">
            <Campo id="excel-anio" label="Año">
              <select
                id="excel-anio"
                name="anio"
                defaultValue={anio}
                onChange={(e) => {
                  setAnio(e.target.value);
                  setMes("");
                }}
                className={campo}
              >
                <option value="" disabled>
                  Selecciona el año…
                </option>
                {anios.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo id="excel-mes" label="Mes">
              <select
                key={anio}
                id="excel-mes"
                name="mes"
                defaultValue={mes}
                onChange={(e) => setMes(e.target.value)}
                disabled={!anio}
                className={campo}
              >
                <option value="" disabled>
                  {anio ? "Selecciona el mes…" : "Primero elige el año"}
                </option>
                {meses.map((m, i) => (
                  <option key={m} value={i + 1}>
                    {m}
                  </option>
                ))}
              </select>
            </Campo>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border px-6 py-4">
            {error && (
              <p className="mr-auto text-sm text-bad" aria-live="polite">
                {error}
              </p>
            )}
            <button
              type="button"
              onClick={() => setAbierto(false)}
              className={`${boton.secundario} min-h-11`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!anio || !mes || pendiente}
              className={`${boton.primario} min-h-11`}
            >
              {pendiente ? "Generando…" : "Generar Excel"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
