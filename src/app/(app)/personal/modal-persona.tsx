"use client";

import { useState } from "react";
import {
  CAMPOS_PERSONA,
  personaSchema,
  valoresDe,
} from "@/modules/identidad/application/esquemas";
import {
  CamposPersona,
  type OpcionCargo,
} from "@/modules/identidad/ui/campos-persona";
import { boton } from "@/shared/ui/estilos";
import { IconoMas } from "@/shared/ui/iconos";
import { PieFormulario } from "@/shared/ui/formulario-modal";
import { Modal } from "@/shared/ui/modal";
import { erroresZod, useFormulario } from "@/shared/ui/use-formulario";
import { INVALIDA_PERSONAL } from "@/modules/identidad/ui/personal-cache";
import { crearPersonaAction, type EstadoIdentidad } from "./actions";

export function ModalPersona({ cargos }: { cargos: OpcionCargo[] }) {
  const [abierto, setAbierto] = useState(false);
  const [vez, setVez] = useState(0);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setVez((n) => n + 1);
          setAbierto(true);
        }}
        className={boton.secundario}
      >
        <IconoMas width={18} height={18} />
        Nueva persona
      </button>
      <Modal
        abierto={abierto}
        onCerrar={() => setAbierto(false)}
        confirmarSalida
        titulo="Nueva persona"
        descripcion="Queda en el personal sin cuenta. Si necesita entrar a la app, créale una cuenta después."
      >
        <FormularioPersona
          key={vez}
          cargos={cargos}
          onListo={() => setAbierto(false)}
        />
      </Modal>
    </>
  );
}

function FormularioPersona({
  cargos,
  onListo,
}: {
  cargos: OpcionCargo[];
  onListo: () => void;
}) {
  // La acción refresca la lista; si salió bien, el modal se cierra.
  const f = useFormulario<EstadoIdentidad>({
    accion: crearPersonaAction,
    invalidar: INVALIDA_PERSONAL,
    onListo,
    validar: (fd) => erroresZod(personaSchema, valoresDe(fd, CAMPOS_PERSONA)),
  });
  return (
    <form {...f.form}>
      <div className="p-6">
        <CamposPersona cargos={cargos} errores={f.errores} />
      </div>
      <PieFormulario
        estado={f.estado}
        pendiente={f.pendiente}
        texto="Guardar persona"
        onCerrar={onListo}
      />
    </form>
  );
}
