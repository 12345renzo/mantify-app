"use client";

import {
  CAMPOS_PERSONA,
  cambiarRolSchema,
  personaSchema,
  valoresDe,
} from "@/modules/identidad/application/esquemas";
import {
  CamposPersona,
  type OpcionCargo,
} from "@/modules/identidad/ui/campos-persona";
import { Campo } from "@/shared/ui/campo";
import { campo } from "@/shared/ui/estilos";
import { PieFormulario, useModal } from "@/shared/ui/formulario-modal";
import { Modal } from "@/shared/ui/modal";
import { erroresZod, useFormulario } from "@/shared/ui/use-formulario";
import { INVALIDA_PERSONAL } from "@/modules/identidad/ui/personal-cache";
import {
  cambiarRolAction,
  editarPersonaAction,
  type EstadoIdentidad,
} from "./actions";

const enlace = "text-sm font-semibold text-primary hover:underline";

export type ValoresPersona = {
  nombres: string;
  apellidos: string;
  tipoDocumento: string;
  numeroDocumento: string;
  cargoId: string;
  telefono: string;
  tipoVinculo: string;
};

export function ModalEditarPersona({
  personaId,
  cargos,
  valores,
}: {
  personaId: string;
  cargos: OpcionCargo[];
  valores: ValoresPersona;
}) {
  const m = useModal();
  return (
    <>
      <button type="button" onClick={m.abrir} className={enlace}>
        Editar
      </button>
      <Modal
        abierto={m.abierto}
        onCerrar={m.cerrar}
        confirmarSalida
        titulo="Editar personal"
        descripcion="Cambia los datos de la persona. Su cuenta y su estado no cambian."
      >
        <FormPersona
          key={m.vez}
          personaId={personaId}
          cargos={cargos}
          valores={valores}
          onCerrar={m.cerrar}
        />
      </Modal>
    </>
  );
}

function FormPersona({
  personaId,
  cargos,
  valores,
  onCerrar,
}: {
  personaId: string;
  cargos: OpcionCargo[];
  valores: ValoresPersona;
  onCerrar: () => void;
}) {
  const f = useFormulario<EstadoIdentidad>({
    accion: editarPersonaAction,
    invalidar: INVALIDA_PERSONAL,
    onListo: onCerrar,
    validar: (fd) => erroresZod(personaSchema, valoresDe(fd, CAMPOS_PERSONA)),
  });
  return (
    <form {...f.form}>
      <input type="hidden" name="personaId" value={personaId} />
      <div className="p-6">
        <CamposPersona cargos={cargos} valores={valores} errores={f.errores} />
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

export function ModalRolCuenta({
  cuentaId,
  correo,
  rol,
  roles,
}: {
  cuentaId: string;
  correo: string;
  rol: string;
  roles: { valor: string; etiqueta: string }[];
}) {
  const m = useModal();
  return (
    <>
      <button type="button" onClick={m.abrir} className={enlace}>
        Cambiar rol
      </button>
      <Modal
        abierto={m.abierto}
        onCerrar={m.cerrar}
        confirmarSalida
        titulo="Cambiar rol de la cuenta"
        descripcion={`${correo}. El correo y la persona no cambian.`}
      >
        <FormRol
          key={m.vez}
          cuentaId={cuentaId}
          rol={rol}
          roles={roles}
          onCerrar={m.cerrar}
        />
      </Modal>
    </>
  );
}

function FormRol({
  cuentaId,
  rol,
  roles,
  onCerrar,
}: {
  cuentaId: string;
  rol: string;
  roles: { valor: string; etiqueta: string }[];
  onCerrar: () => void;
}) {
  const f = useFormulario<EstadoIdentidad>({
    accion: cambiarRolAction,
    invalidar: INVALIDA_PERSONAL,
    onListo: onCerrar,
    validar: (fd) =>
      erroresZod(cambiarRolSchema, valoresDe(fd, ["cuentaId", "rol"])),
  });
  return (
    <form {...f.form}>
      <input type="hidden" name="cuentaId" value={cuentaId} />
      <div className="p-6">
        <Campo id="rol-cuenta" label="Rol" error={f.errores.rol}>
          <select
            id="rol-cuenta"
            name="rol"
            defaultValue={rol}
            className={campo}
          >
            {roles.map((r) => (
              <option key={r.valor} value={r.valor}>
                {r.etiqueta}
              </option>
            ))}
          </select>
        </Campo>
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
