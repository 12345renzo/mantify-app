"use client";

import { useState, type ReactNode } from "react";
import type { Lectura } from "@/modules/equipos/application/repositorios";
import { ORIGENES_LECTURA } from "@/modules/equipos/domain/equipo";
import { formatoHorometro } from "@/modules/equipos/ui/formato";
import { formatoFecha, formatoFechaHora } from "@/shared/ui/formato";
import { Paginacion, paginar, ponerEnUrl } from "@/shared/ui/paginacion";

type Tab = "datos" | "horometro";

// Las dos pestañas llegan ya pintadas desde el servidor: cambiar de una a otra no va al servidor.
export function PestanasEquipo({
  inicial,
  total,
  datos,
  horometro,
}: {
  inicial: Tab;
  total: number;
  datos: ReactNode;
  horometro: ReactNode;
}) {
  const [tab, setTab] = useState<Tab>(inicial);
  const pestaña = (valor: Tab, texto: string) => (
    <button
      type="button"
      onClick={() => {
        setTab(valor);
        ponerEnUrl({ tab: valor === "horometro" ? "horometro" : null });
      }}
      aria-current={tab === valor ? "page" : undefined}
      className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
        tab === valor ? "bg-primary-soft text-fg" : "text-muted hover:text-fg"
      }`}
    >
      {texto}
    </button>
  );
  return (
    <>
      <nav
        aria-label="Secciones del equipo"
        className="mb-6 inline-flex rounded-lg border border-border p-1"
      >
        {pestaña("datos", "Datos")}
        {pestaña("horometro", `Horómetro (${total})`)}
      </nav>
      {tab === "datos" ? datos : horometro}
    </>
  );
}

export function TablaLecturas({
  lecturas,
  tipoMedidor,
  paginaInicial,
}: {
  lecturas: Lectura[];
  tipoMedidor: "HORAS" | "KILOMETROS";
  paginaInicial: string | undefined;
}) {
  const [pagina, setPagina] = useState(paginaInicial);
  if (lecturas.length === 0) {
    return (
      <p className="px-5 py-12 text-center text-sm text-muted">
        Sin lecturas todavía.
      </p>
    );
  }
  const pag = paginar(lecturas, pagina);
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <thead className="bg-surface-2/70 text-left">
            <tr>
              {["Fecha", "Lectura", "Origen", "Detalle", "Registrada por"].map(
                (th) => (
                  <th
                    key={th}
                    className={`px-5 py-3 text-[10px] font-semibold tracking-[0.13em] text-muted uppercase ${
                      th === "Lectura" ? "text-right" : ""
                    }`}
                  >
                    {th}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pag.items.map((l) => (
              <tr key={l.id} className={l.esCorreccion ? "bg-bad-soft/40" : ""}>
                <td className="px-5 py-3 whitespace-nowrap tabular-nums">
                  {formatoFecha(l.fecha)}
                </td>
                <td className="px-5 py-3 text-right font-mono text-[12px] whitespace-nowrap tabular-nums">
                  {formatoHorometro(l.valor, tipoMedidor)}
                </td>
                <td className="px-5 py-3 whitespace-nowrap text-muted">
                  {ORIGENES_LECTURA[l.origen]}
                </td>
                <td className="px-5 py-3">
                  {l.esCorreccion ? (
                    <span className="text-bad">
                      <strong className="font-semibold">Corrección:</strong>{" "}
                      {l.motivo}
                    </span>
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className="px-5 py-3">
                  <span className="font-medium">{l.autor ?? "Sistema"}</span>
                  <span className="block font-mono text-[11px] text-muted">
                    {formatoFechaHora(l.creadoEn)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Paginacion
        param="pagina"
        params={{}}
        pagina={pag.pagina}
        paginas={pag.paginas}
        total={pag.total}
        alCambiar={(n) => {
          setPagina(String(n));
          ponerEnUrl({ tab: "horometro", pagina: n });
        }}
      />
    </>
  );
}
