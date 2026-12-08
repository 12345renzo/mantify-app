"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { nuevoReporteSchema } from "@/modules/estatus/application/esquemas";
import { porcentaje } from "@/modules/estatus/domain/indicadores";
import { estatusCache } from "@/modules/estatus/ui/estatus-cache";
import { Campo } from "@/shared/ui/campo";
import { boton, campo, micro, tarjeta } from "@/shared/ui/estilos";
import { formatoFecha } from "@/shared/ui/formato";
import { IconoFlecha, IconoMas } from "@/shared/ui/iconos";
import { Modal } from "@/shared/ui/modal";
import { erroresZod, useFormulario } from "@/shared/ui/use-formulario";
import { crearReporteAction, type EstadoEstatus } from "./actions";
import { EtiquetaSituacion } from "./piezas";

export function InicioEstatus({ puedeCrear }: { puedeCrear: boolean }) {
  const r = useQuery(estatusCache.inicio);
  if (r.isError && !r.data) throw r.error;
  const datos = r.data;
  if (!datos) return null;
  const hoyExiste = datos.reportes.some((x) => x.fecha === datos.hoy);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
      {puedeCrear ? (
        <NuevoReporte hoy={datos.hoy} hoyExiste={hoyExiste} />
      ) : (
        <section className={`${tarjeta} p-5 text-sm text-muted sm:p-6`}>
          Solo lectura: el reporte del día lo capturan el técnico, el supervisor y el planificador.
        </section>
      )}

      <section className={tarjeta} data-resultados>
        <h2 className="border-b border-border px-5 py-4 font-semibold sm:px-6">Últimos reportes</h2>
        {datos.reportes.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted sm:px-6">
            Todavía no hay reportes. Crea el del día para empezar.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {datos.reportes.map((x) => (
              <li key={x.id}>
                <Link
                  href={`/estatus/${x.fecha}`}
                  className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 transition-colors hover:bg-surface-2/70 sm:px-6"
                >
                  <span className="font-semibold">{formatoFecha(x.fecha)}</span>
                  <EtiquetaSituacion situacion={x.situacion} />
                  <span className="ml-auto text-sm text-muted">
                    {x.total} equipos · {porcentaje(x.disponibles, x.total).toFixed(1)}% disp.
                  </span>
                  <IconoFlecha width={16} height={16} className="text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function NuevoReporte({ hoy, hoyExiste }: { hoy: string; hoyExiste: boolean }) {
  const router = useRouter();
  const f = useFormulario<EstadoEstatus>({
    accion: crearReporteAction,
    onListo: () => {},
    invalidar: [estatusCache.todo],
    validar: (fd) => erroresZod(nuevoReporteSchema, { fecha: String(fd.get("fecha") ?? "") }),
  });
  // La pregunta «¿Abrir el existente?» sale una vez por respuesta del servidor.
  const [descartada, setDescartada] = useState<EstadoEstatus | null>(null);
  const existe = f.estado.existe && descartada !== f.estado ? f.estado.existe : null;

  return (
    <section className={`${tarjeta} p-5 sm:p-6`}>
      <h2 className="font-semibold">Nuevo reporte del día</h2>
      <p className="mt-1 text-sm text-muted">
        Copia el estado, la ubicación y las horas de los parados del último día cerrado. Los
        borradores no se copian.
      </p>
      <form {...f.form} className="mt-4 flex flex-col gap-4">
        <Campo id="estatus-fecha" label="Fecha" error={f.errores.fecha}>
          <input
            id="estatus-fecha"
            name="fecha"
            type="date"
            max={hoy}
            defaultValue={hoy}
            required
            aria-invalid={!!f.errores.fecha}
            className={campo}
          />
        </Campo>
        {f.estado.error && (
          <p className="text-sm text-bad" role="alert">
            {f.estado.error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={f.pendiente} className={`${boton.primario} min-h-11`}>
            <IconoMas width={16} height={16} aria-hidden />
            {f.pendiente ? "Creando…" : "Nuevo reporte del día"}
          </button>
          {hoyExiste && (
            <Link href={`/estatus/${hoy}`} className={`${boton.secundario} min-h-11`}>
              Abrir el de hoy
            </Link>
          )}
        </div>
      </form>

      <Modal
        abierto={!!existe}
        onCerrar={() => setDescartada(f.estado)}
        titulo="Ese día ya tiene reporte"
      >
        <p className="px-6 py-5 text-sm">
          Ya existe un reporte para el {formatoFecha(existe)}. ¿Abrir el existente?
        </p>
        <div className="flex flex-wrap justify-end gap-3 border-t border-border px-6 py-4">
          <button type="button" className={boton.secundario} onClick={() => setDescartada(f.estado)}>
            Cancelar
          </button>
          <button
            type="button"
            className={boton.primario}
            onClick={() => router.push(`/estatus/${existe}`)}
          >
            Abrir
          </button>
        </div>
      </Modal>
      <p className={`${micro} mt-5`}>Máximo hoy · no hay fechas futuras</p>
    </section>
  );
}
