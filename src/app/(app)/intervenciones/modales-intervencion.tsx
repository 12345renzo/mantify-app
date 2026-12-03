"use client";

import { useRouter } from "next/navigation";
import { LIMITES_IMPORTACION } from "@/modules/equipos/domain/importacion";
import { avisar } from "@/shared/ui/avisos";
import { Campo } from "@/shared/ui/campo";
import { boton, campo } from "@/shared/ui/estilos";
import { useModal } from "@/shared/ui/formulario-modal";
import { Modal } from "@/shared/ui/modal";
import { useFormulario } from "@/shared/ui/use-formulario";
import { importarAction, type EstadoImportacion } from "./actions";

const COLUMNAS: [string, string][] = [
  [
    "ID_IMPORTACION",
    "Opcional. Sin él se arma del contenido: importar el mismo archivo no duplica. También acepta el Excel de Google Forms (Respuestas de formulario).",
  ],
  ["EQUIPO", "Código de un equipo ya registrado."],
  ["MOTIVO", "Código (MCI, PM1…) o nombre del motivo."],
  ["INICIO · FIN", "Fecha y hora: 2026-11-19 08:30 o 19/11/2026 08:30."],
  ["HOROMETRO_INICIO · HOROMETRO_FIN", "Números con punto decimal."],
  ["DESCRIPCION", "Tarea realizada."],
  ["RESPONSABLE", "Nombre y apellido, o el del externo."],
  [
    "AREA_DEMORA · AREA_PARADA",
    "Opcionales. Responsable de la demora o de la parada (Mantenimiento, Logística, Proveedor…); otro texto queda como «Otros».",
  ],
];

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
        titulo="Importar intervenciones desde Excel"
        descripcion="Intervenciones ya cerradas del historial. Importar el mismo archivo dos veces no duplica nada."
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
        return { archivo: "Elige un archivo .xlsx." };
      }
      if (!a.name.toLowerCase().endsWith(".xlsx")) {
        return { archivo: "El archivo no es un Excel .xlsx." };
      }
      if (a.size > LIMITES_IMPORTACION.bytes) {
        return { archivo: "El archivo pasa de 2 MB." };
      }
      return {};
    },
  });
  const { estado, pendiente } = f;

  if (estado.resumen) {
    const r = estado.resumen;
    return (
      <div className="flex flex-col gap-4 p-6">
        <div className="grid gap-3 sm:grid-cols-3">
          <Cifra valor={r.creadas} texto="creadas" color="text-ok" />
          <Cifra
            valor={r.repetidas}
            texto="ya importadas"
            color={r.repetidas ? "text-warn" : "text-muted"}
          />
          <Cifra
            valor={r.errores.length}
            texto="con error"
            color={r.errores.length ? "text-bad" : "text-muted"}
          />
        </div>
        {(r.conCruce > 0 || r.repetidas > 0) && (
          <ul className="list-disc pl-5 text-sm text-muted">
            {r.repetidas > 0 && (
              <li>
                {r.repetidas}{" "}
                {r.repetidas === 1 ? "fila ya estaba" : "filas ya estaban"}{" "}
                importada{r.repetidas === 1 ? "" : "s"} (mismo ID): no se
                duplicaron.
              </li>
            )}
            {r.conCruce > 0 && (
              <li>
                {r.conCruce} parada(s) se cruzan con otra del mismo equipo.
              </li>
            )}
          </ul>
        )}
        {r.errores.length > 0 && (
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
                {r.errores.map((x) => (
                  <tr key={`${x.fila}-${x.motivo}`}>
                    <td className="px-4 py-2 font-mono tabular-nums">
                      {x.fila}
                    </td>
                    <td className="px-4 py-2">{x.motivo}</td>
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
              `Importación terminada: ${r.creadas} creadas${r.errores.length ? `, ${r.errores.length} con error` : ""}.`,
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
      <div className="flex flex-col gap-5 p-6">
        <Campo
          id="archivo"
          label="Archivo .xlsx (máx. 2 MB, 1000 filas)"
          error={f.errores.archivo ?? estado.error}
        >
          <input
            id="archivo"
            name="archivo"
            type="file"
            required
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className={`${campo} file:mr-3 file:rounded-md file:border-0 file:bg-surface-2 file:px-3 file:py-1 file:text-sm file:font-medium`}
          />
        </Campo>
        <div className="rounded-lg bg-surface-2 p-4 text-sm">
          <p className="font-medium">Primera fila: encabezados. Columnas:</p>
          <dl className="mt-2 grid gap-x-4 gap-y-1.5 sm:grid-cols-[auto_1fr]">
            {COLUMNAS.map(([col, ayuda]) => (
              <div key={col} className="contents">
                <dt className="font-mono text-xs font-semibold">{col}</dt>
                <dd className="text-muted">{ayuda}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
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
