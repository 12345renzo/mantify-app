"use client";

import { useState } from "react";
import { Campo } from "@/shared/ui/campo";
import { campo, campo2 } from "@/shared/ui/estilos";

export type OpcionCargo = { id: string; nombre: string; activo: boolean };

// Valor del select para escribir un cargo que la empresa aún no tiene (se crea al guardar la persona).
export const CARGO_OTRO = "OTRO";

type Props = {
  // Cargos de la empresa. Los desactivados solo salen si son el cargo actual de la persona.
  cargos: OpcionCargo[];
  // Valores iniciales (editar). Los campos no se reinician tras un error: no hace falta devolverlos.
  valores?: Record<string, string>;
  errores?: Record<string, string | undefined>;
};

// Datos de una persona del personal. No lleva correo: el correo es de la cuenta.
// Los errores llegan de useFormulario (mismo personaSchema que el servidor).
export function CamposPersona({ cargos, valores = {}, errores = {} }: Props) {
  const inv = (k: string) => (errores[k] ? true : undefined);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Campo id="nombres" label="Nombres" error={errores.nombres}>
        <input
          id="nombres"
          name="nombres"
          maxLength={80}
          defaultValue={valores.nombres}
          className={campo}
          aria-invalid={inv("nombres")}
        />
      </Campo>
      <Campo id="apellidos" label="Apellidos" error={errores.apellidos}>
        <input
          id="apellidos"
          name="apellidos"
          maxLength={80}
          defaultValue={valores.apellidos}
          className={campo}
          aria-invalid={inv("apellidos")}
        />
      </Campo>
      <Campo
        id="tipoDocumento"
        label="Documento"
        opcional
        ancho
        error={errores.numeroDocumento ?? errores.tipoDocumento}
      >
        <div className="flex gap-2">
          <select
            id="tipoDocumento"
            name="tipoDocumento"
            defaultValue={valores.tipoDocumento ?? ""}
            className={`${campo2} w-40 shrink-0`}
            aria-label="Tipo de documento"
          >
            <option value="">—</option>
            <option value="DNI">DNI</option>
            <option value="CE">CE</option>
            <option value="PASAPORTE">Pasaporte</option>
          </select>
          <input
            id="numeroDocumento"
            name="numeroDocumento"
            maxLength={15}
            defaultValue={valores.numeroDocumento}
            placeholder="Número"
            className={`${campo} min-w-0 flex-1 tabular-nums`}
            aria-label="Número de documento"
            aria-invalid={inv("numeroDocumento")}
          />
        </div>
      </Campo>
      <SelectorCargo cargos={cargos} valores={valores} errores={errores} />
      <Campo id="telefono" label="Teléfono" opcional error={errores.telefono}>
        <input
          id="telefono"
          name="telefono"
          type="tel"
          maxLength={20}
          defaultValue={valores.telefono}
          placeholder="+51 999 999 999"
          className={`${campo} tabular-nums`}
          aria-invalid={inv("telefono")}
        />
      </Campo>
      <Campo
        id="tipoVinculo"
        label="Vínculo"
        opcional
        error={errores.tipoVinculo}
      >
        <select
          id="tipoVinculo"
          name="tipoVinculo"
          defaultValue={valores.tipoVinculo ?? ""}
          className={campo}
        >
          <option value="">—</option>
          <option value="PROPIO">Personal propio</option>
          <option value="CONTRATISTA">Contratista</option>
        </select>
      </Campo>
    </div>
  );
}

function SelectorCargo({ cargos, valores, errores }: Required<Props>) {
  const [elegido, setElegido] = useState(
    valores.cargoId ?? (cargos.some((c) => c.activo) ? "" : CARGO_OTRO),
  );
  const visibles = cargos.filter((c) => c.activo || c.id === valores.cargoId);
  return (
    <>
      <Campo id="cargoId" label="Cargo" error={errores.cargoId}>
        <select
          id="cargoId"
          name="cargoId"
          defaultValue={elegido}
          onChange={(e) => setElegido(e.target.value)}
          className={campo}
          aria-invalid={errores.cargoId ? true : undefined}
        >
          <option value="" disabled>
            Elige…
          </option>
          {visibles.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
              {c.activo ? "" : " (desactivado)"}
            </option>
          ))}
          <option value={CARGO_OTRO}>Otro…</option>
        </select>
      </Campo>
      {elegido === CARGO_OTRO && (
        <Campo
          id="cargoNuevo"
          label="Otro cargo"
          error={errores.cargoNuevo}
          ayuda="Se agrega a los cargos de la empresa al guardar."
        >
          <input
            id="cargoNuevo"
            name="cargoNuevo"
            maxLength={80}
            defaultValue={valores.cargoNuevo}
            placeholder="Mecánico, operador…"
            className={campo}
            aria-invalid={errores.cargoNuevo ? true : undefined}
          />
        </Campo>
      )}
    </>
  );
}
