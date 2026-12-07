"use client";

import { valoresDe } from "@/modules/identidad/application/esquemas";
import type {
  EmpresaResumen,
  Plan,
} from "@/modules/plataforma/application/consultas";
import {
  CAMPOS_EMPRESA,
  editarEmpresaSchema,
  renovarEmpresaSchema,
} from "@/modules/plataforma/application/esquemas";
import { puedeRenovar } from "@/modules/plataforma/domain/estado-membresia";
import {
  calcularFinMembresia,
  DIAS_MEMBRESIA,
  calcularInicioNuevaMembresia,
  esDemo,
  planesParaRenovar,
} from "@/modules/plataforma/domain/regla-nueva-membresia";
import { diasEntre, type FechaISO } from "@/shared/kernel/fechas";
import { Campo } from "@/shared/ui/campo";
import { campo, etiqueta } from "@/shared/ui/estilos";
import { PieFormulario, useModal } from "@/shared/ui/formulario-modal";
import { formatoFecha, formatoMoneda } from "@/shared/ui/formato";
import { Modal } from "@/shared/ui/modal";
import { erroresZod, useFormulario } from "@/shared/ui/use-formulario";
import { INVALIDA_EMPRESAS } from "@/modules/plataforma/ui/empresas-cache";
import {
  darDeBajaAction,
  editarEmpresaAction,
  renovarEmpresaAction,
  type EstadoFormulario,
} from "./actions";
import { CamposEmpresa, prepararLogo, validarEmpresa } from "./campos-empresa";

// 44 px de alto en el celular (área táctil); compactos desde sm: dentro de la tabla.
const enlace =
  "inline-flex min-h-11 items-center rounded-md border border-transparent px-3 py-1 text-xs font-semibold transition-colors hover:border-border hover:bg-surface-2 sm:min-h-0 sm:px-2";

export function AccionesFila({
  empresa,
  planes,
  hoy,
  refrescar = false,
}: {
  empresa: EmpresaResumen;
  planes: Plan[];
  hoy: FechaISO;
  // Ficha de la empresa (se pinta en el servidor): además de la caché, se vuelve a pintar.
  refrescar?: boolean;
}) {
  const baja = useModal();
  const renovar = useModal();
  const editar = useModal();

  const enDemo = esDemo(planes.find((p) => p.id === empresa.planId)?.codigo);
  const inicio = calcularInicioNuevaMembresia(
    empresa.fechaFin,
    hoy,
    empresa.diasGracia,
    empresa.motivoInactivacion !== null,
    enDemo,
  );
  const dias = empresa.fechaFin ? diasEntre(hoy, empresa.fechaFin) : 0;

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {empresa.estado !== "INACTIVA" && (
        <button
          type="button"
          onClick={baja.abrir}
          className={`${enlace} text-bad`}
        >
          Dar de baja
        </button>
      )}
      {puedeRenovar(empresa.estado) && (
        <button
          type="button"
          onClick={renovar.abrir}
          className={`${enlace} text-fg`}
        >
          Renovar
        </button>
      )}
      <button
        type="button"
        onClick={editar.abrir}
        className={`${enlace} border-primary/20 bg-primary-soft text-primary hover:border-primary/35 hover:bg-primary-soft/70`}
      >
        Editar
      </button>

      {/* Solo confirmar: sin aviso al salir. */}
      <Modal
        abierto={baja.abierto}
        onCerrar={baja.cerrar}
        titulo="Dar de baja"
        descripcion={`¿Estás seguro de dar de baja a ${empresa.nombre}?`}
      >
        <FormBaja
          refrescar={refrescar}
          key={baja.vez}
          empresaId={empresa.id}
          diasPerdidos={Math.max(dias, 0)}
          onCerrar={baja.cerrar}
        />
      </Modal>
      <Modal
        abierto={renovar.abierto}
        onCerrar={renovar.cerrar}
        confirmarSalida
        titulo="Renovar membresía"
        descripcion={
          enDemo
            ? `${empresa.nombre} está en Demo: el plan de pago empieza hoy y cierra la prueba.`
            : `${empresa.nombre}. ${DIAS_MEMBRESIA} días al precio actual del plan elegido.`
        }
      >
        <FormRenovar
          refrescar={refrescar}
          key={renovar.vez}
          empresa={empresa}
          planes={planesParaRenovar(planes)}
          inicio={inicio}
          onCerrar={renovar.cerrar}
        />
      </Modal>
      <Modal
        abierto={editar.abierto}
        onCerrar={editar.cerrar}
        confirmarSalida
        ancho
        titulo="Editar empresa"
        descripcion="El plan no se cambia aquí: se elige al renovar."
      >
        <FormEditar
          refrescar={refrescar}
          key={editar.vez}
          empresa={empresa}
          onCerrar={editar.cerrar}
        />
      </Modal>
    </div>
  );
}

function FormBaja({
  empresaId,
  diasPerdidos,
  onCerrar,
  refrescar,
}: {
  empresaId: string;
  diasPerdidos: number;
  onCerrar: () => void;
  refrescar: boolean;
}) {
  const f = useFormulario<EstadoFormulario>({
    accion: darDeBajaAction,
    onListo: onCerrar,
    refrescar,
    invalidar: INVALIDA_EMPRESAS,
  });
  return (
    <form {...f.form}>
      <input type="hidden" name="empresaId" value={empresaId} />
      <p className="p-6 text-sm leading-relaxed">
        Sus usuarios no podrán entrar hasta que renueve.
        {diasPerdidos > 0 &&
          ` Perderá ${diasPerdidos === 1 ? "el día que le queda" : `los ${diasPerdidos} días que le quedan`}.`}
      </p>
      <PieFormulario
        estado={f.estado}
        pendiente={f.pendiente}
        texto="Sí, dar de baja"
        peligro
        onCerrar={onCerrar}
      />
    </form>
  );
}

function FormRenovar({
  empresa,
  planes,
  inicio,
  onCerrar,
  refrescar,
}: {
  empresa: EmpresaResumen;
  planes: Plan[];
  inicio: FechaISO;
  onCerrar: () => void;
  refrescar: boolean;
}) {
  const f = useFormulario<EstadoFormulario>({
    accion: renovarEmpresaAction,
    onListo: onCerrar,
    refrescar,
    invalidar: INVALIDA_EMPRESAS,
    validar: (fd) =>
      erroresZod(
        renovarEmpresaSchema,
        valoresDe(fd, ["empresaId", "planId", "referencia"]),
      ),
  });
  return (
    <form {...f.form}>
      <input type="hidden" name="empresaId" value={empresa.id} />
      <div className="grid gap-5 p-6">
        <fieldset>
          <legend className={etiqueta}>Plan</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {planes.map((p) => {
              const noCubre =
                p.maxAccesos !== null && empresa.cuentas > p.maxAccesos;
              return (
                <label
                  key={p.id}
                  className="flex cursor-pointer has-disabled:cursor-not-allowed has-disabled:opacity-55 items-start gap-3 rounded-xl border border-border bg-surface p-4 transition-[border-color,background-color,box-shadow] has-checked:border-primary/60 has-checked:bg-primary-soft/60 has-checked:shadow-[inset_3px_0_0_var(--primary)]"
                >
                  <input
                    type="radio"
                    name="planId"
                    value={p.id}
                    defaultChecked={p.id === empresa.planId && !noCubre}
                    disabled={noCubre}
                    className="mt-1 accent-[var(--primary)]"
                  />
                  <span>
                    <span className="block font-semibold">
                      {p.nombre}
                      {p.id === empresa.planId && (
                        <span className="ml-2 text-xs font-normal text-muted">
                          (actual)
                        </span>
                      )}
                    </span>
                    <span className="text-sm text-muted tabular-nums">
                      {formatoMoneda(p.precioMensual, p.moneda)} / mes ·{" "}
                      {p.maxAccesos
                        ? `${p.maxAccesos} accesos`
                        : "accesos sin límite"}
                    </span>
                    {noCubre && (
                      <span className="mt-1 block text-xs text-bad">
                        Tiene {empresa.cuentas} cuentas; este plan permite{" "}
                        {p.maxAccesos}.
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>
          {f.errores.planId && (
            <p data-error className="mt-1.5 text-sm text-bad" role="alert">
              {f.errores.planId}
            </p>
          )}
        </fieldset>
        <p className="rounded-lg border border-border bg-surface-2/40 p-3.5 text-sm tabular-nums">
          Cubrirá del <strong>{formatoFecha(inicio)}</strong> al{" "}
          <strong>{formatoFecha(calcularFinMembresia(inicio))}</strong>
        </p>
        <Campo
          id="referencia"
          label="N.º de operación"
          opcional
          error={f.errores.referencia}
        >
          <input
            id="referencia"
            name="referencia"
            maxLength={80}
            className={campo}
          />
        </Campo>
      </div>
      <PieFormulario
        estado={f.estado}
        pendiente={f.pendiente}
        texto="Renovar y registrar pago"
        onCerrar={onCerrar}
      />
    </form>
  );
}

function FormEditar({
  empresa,
  onCerrar,
  refrescar,
}: {
  empresa: EmpresaResumen;
  onCerrar: () => void;
  refrescar: boolean;
}) {
  const f = useFormulario<EstadoFormulario>({
    accion: editarEmpresaAction,
    onListo: onCerrar,
    refrescar,
    invalidar: INVALIDA_EMPRESAS,
    validar: (fd) =>
      validarEmpresa(
        editarEmpresaSchema,
        ["empresaId", ...CAMPOS_EMPRESA.filter((c) => c !== "planId")],
        fd,
      ),
    preparar: prepararLogo,
  });
  return (
    <form {...f.form}>
      <input type="hidden" name="empresaId" value={empresa.id} />
      <div className="grid gap-5 p-6 sm:grid-cols-2">
        <CamposEmpresa
          errores={f.errores}
          tieneLogo={empresa.tieneLogo}
          empresaId={empresa.id}
          valores={{
            nombre: empresa.nombre,
            ruc: empresa.ruc,
            razonSocial: empresa.razonSocial ?? "",
            correoContacto: empresa.correoContacto ?? "",
            diasGracia: String(empresa.diasGracia),
          }}
        />
      </div>
      <PieFormulario
        estado={f.estado}
        pendiente={f.pendiente}
        texto="Guardar cambios"
        onCerrar={onCerrar}
      />
    </form>
  );
}
