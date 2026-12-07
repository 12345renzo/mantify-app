"use client";

import { Suspense, use } from "react";
import type { MiFicha } from "@/modules/identidad/application/consultas";
import { codigosSchema, valoresDe } from "@/modules/identidad/application/esquemas";
import {
  CAMPOS_CODIGOS,
  CODIGOS_OPERACIONES,
  tieneCodigo,
} from "@/modules/identidad/domain/codigos-operaciones";
import { Campo } from "@/shared/ui/campo";
import { campo } from "@/shared/ui/estilos";
import { PieFormulario } from "@/shared/ui/formulario-modal";
import { Modal } from "@/shared/ui/modal";
import { erroresZod, useFormulario } from "@/shared/ui/use-formulario";
import { guardarCodigosAction, type EstadoCodigos } from "./actions";

// «Códigos de operaciones» (solo el planificador): los códigos de formato que su empresa imprime en
// cada reporte. Sin el código de una operación, esa operación no deja crear registros.
// Los valores actuales vienen con los datos de «Ver empresa» (los pide el layout al cargar).
export function ModalCodigos({
  abierto,
  onCerrar,
  datos,
}: {
  abierto: boolean;
  onCerrar: () => void;
  datos: Promise<MiFicha | null>;
}) {
  return (
    <Modal
      abierto={abierto}
      onCerrar={onCerrar}
      confirmarSalida
      titulo="Códigos de operaciones"
      descripcion="El código de formato de tu empresa para cada reporte. Sin él, no se pueden crear registros de esa operación."
    >
      {abierto && (
        <Suspense
          fallback={
            <p className="py-10 text-center text-sm text-muted" role="status">
              Cargando códigos…
            </p>
          }
        >
          <Formulario datos={datos} onCerrar={onCerrar} />
        </Suspense>
      )}
    </Modal>
  );
}

function Formulario({
  datos,
  onCerrar,
}: {
  datos: Promise<MiFicha | null>;
  onCerrar: () => void;
}) {
  const actuales = use(datos)?.empresa?.codigos;
  // Al guardar se vuelve a pintar el layout: desaparece el aviso y «Ver empresa» trae lo nuevo.
  const f = useFormulario<EstadoCodigos>({
    accion: guardarCodigosAction,
    onListo: onCerrar,
    refrescar: true,
    validar: (fd) => erroresZod(codigosSchema, valoresDe(fd, CAMPOS_CODIGOS)),
  });
  if (!actuales) {
    return (
      <p className="m-6 rounded-lg bg-bad-soft px-3 py-2 text-sm text-bad" role="alert">
        No se pudieron cargar los códigos. Recarga la página e inténtalo de nuevo.
      </p>
    );
  }
  return (
    <form {...f.form}>
      <div className="grid gap-4 p-6">
        {CODIGOS_OPERACIONES.map((c) => {
          const actual = actuales[c.campo];
          const falta = !tieneCodigo(actual);
          return (
            <Campo
              key={c.campo}
              id={`codigo-${c.campo}`}
              label={c.etiqueta}
              error={f.errores[c.campo]}
              ayuda={
                falta
                  ? "Sin código: no se pueden crear estos registros hasta que lo ingreses."
                  : "Sale en el encabezado y el pie del PDF, y en el nombre del archivo."
              }
            >
              <input
                id={`codigo-${c.campo}`}
                name={c.campo}
                defaultValue={falta ? "" : actual}
                placeholder={`Ej. ${c.ejemplo}`}
                maxLength={40}
                autoComplete="off"
                autoCapitalize="characters"
                className={campo}
              />
            </Campo>
          );
        })}
      </div>
      <PieFormulario
        estado={f.estado}
        pendiente={f.pendiente}
        texto="Guardar códigos"
        onCerrar={onCerrar}
      />
    </form>
  );
}
