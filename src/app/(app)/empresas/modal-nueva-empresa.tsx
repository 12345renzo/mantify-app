"use client";

import type { Plan } from "@/modules/plataforma/application/consultas";
import {
  CAMPOS_EMPRESA,
  crearEmpresaSchema,
} from "@/modules/plataforma/application/esquemas";
import { boton, etiqueta } from "@/shared/ui/estilos";
import { PieFormulario, useModal } from "@/shared/ui/formulario-modal";
import { planesParaRenovar } from "@/modules/plataforma/domain/regla-nueva-membresia";
import { formatoMoneda } from "@/shared/ui/formato";
import { IconoMas } from "@/shared/ui/iconos";
import { Modal } from "@/shared/ui/modal";
import { useFormulario } from "@/shared/ui/use-formulario";
import { INVALIDA_EMPRESAS } from "@/modules/plataforma/ui/empresas-cache";
import { crearEmpresaAction, type EstadoFormulario } from "./actions";
import { CamposEmpresa, prepararLogo, validarEmpresa } from "./campos-empresa";

export function ModalNuevaEmpresa({
  planes,
  texto = "Nueva empresa",
}: {
  planes: Plan[];
  texto?: string;
}) {
  const m = useModal();
  return (
    <>
      <button
        type="button"
        onClick={m.abrir}
        className={`${boton.primario} min-h-11`}
      >
        <IconoMas width={18} height={18} />
        {texto}
      </button>
      <Modal
        abierto={m.abierto}
        onCerrar={m.cerrar}
        confirmarSalida
        ancho
        titulo="Nueva empresa"
        descripcion="El plan elegido corre desde hoy: con Estándar o Pro se registra su pago; la Demo es gratis 7 días."
      >
        <NuevaEmpresaForm key={m.vez} planes={planes} onCerrar={m.cerrar} />
      </Modal>
    </>
  );
}

// Al crear, la acción devuelve el detalle de la empresa y el modal se cierra.
function NuevaEmpresaForm({
  planes,
  onCerrar,
}: {
  planes: Plan[];
  onCerrar: () => void;
}) {
  const f = useFormulario<EstadoFormulario>({
    accion: crearEmpresaAction,
    onListo: onCerrar,
    invalidar: INVALIDA_EMPRESAS,
    validar: (fd) => validarEmpresa(crearEmpresaSchema, CAMPOS_EMPRESA, fd),
    preparar: prepararLogo,
  });

  return (
    <form {...f.form}>
      <div className="grid gap-5 p-6 sm:grid-cols-2">
        <CamposEmpresa errores={f.errores} />
        <fieldset className="sm:col-span-2">
          <legend className={etiqueta}>Plan</legend>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {planes.map((p) => (
              <label
                key={p.id}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface p-4 transition-[border-color,background-color,box-shadow] has-checked:border-primary/60 has-checked:bg-primary-soft/60 has-checked:shadow-[inset_3px_0_0_var(--primary)]"
              >
                <input
                  type="radio"
                  name="planId"
                  value={p.id}
                  // Por defecto el primer plan de pago: la Demo se elige a propósito.
                  defaultChecked={p.id === planesParaRenovar(planes)[0]?.id}
                  className="mt-1 accent-[var(--primary)]"
                />
                <span>
                  <span className="block font-semibold">{p.nombre}</span>
                  <span className="text-sm text-muted tabular-nums">
                    {p.precioMensual === 0
                      ? `Gratis ${p.dias} días, sin gracia`
                      : `${formatoMoneda(p.precioMensual, p.moneda)} / mes`}{" "}
                    ·{" "}
                    {p.maxAccesos
                      ? `${p.maxAccesos} accesos`
                      : "accesos sin límite"}
                  </span>
                </span>
              </label>
            ))}
          </div>
          {f.errores.planId && (
            <p data-error className="mt-1.5 text-sm text-bad" role="alert">
              {f.errores.planId}
            </p>
          )}
        </fieldset>
      </div>
      <PieFormulario
        estado={f.estado}
        pendiente={f.pendiente}
        texto="Crear empresa"
        onCerrar={onCerrar}
      />
    </form>
  );
}
