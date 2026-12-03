"use client";

import { useState } from "react";
import {
  asignarPersonaSchema,
  CAMPOS_PERSONA,
  crearCuentaSchema,
  personaSchema,
  valoresDe,
} from "../application/esquemas";
import { Campo } from "@/shared/ui/campo";
import { boton, campo, etiqueta } from "@/shared/ui/estilos";
import { erroresZod, useFormulario } from "@/shared/ui/use-formulario";
import { CamposPersona, type OpcionCargo } from "./campos-persona";
import { Credenciales } from "./credenciales";

export type EstadoFormularioCuenta = {
  error?: string;
  exito?: string;
  errores?: Record<string, string | undefined>;
  valores?: Record<string, string>;
  credenciales?: { correo: string; clave: string };
};

type Props = {
  accion: (
    previo: EstadoFormularioCuenta,
    fd: FormData,
  ) => Promise<EstadoFormularioCuenta>;
  // Crear: elige rol. Asignar: la cuenta ya existe y su rol no cambia.
  modo:
    | {
        tipo: "crear";
        roles: { valor: string; etiqueta: string }[];
        empresaId?: string;
      }
    // correo: el que tenía la cuenta, ya escrito para conservarlo o cambiarlo.
    | { tipo: "asignar"; cuentaId: string; correo?: string };
  personasLibres: { id: string; nombre: string }[];
  // Para la persona nueva: cargos de la empresa (o «Otro…» para crear uno).
  cargos: OpcionCargo[];
  textoBoton: string;
  // Se llama con "Listo", después de ver las credenciales.
  onListo: () => void;
};

export function FormularioCuenta({
  accion,
  modo,
  personasLibres,
  cargos,
  textoBoton,
  onListo,
}: Props) {
  const [origen, setOrigen] = useState<"nueva" | "existente">(
    modo.tipo === "asignar" ? "existente" : "nueva",
  );
  // Mismos esquemas que la server action. Al salir bien no se cierra: primero se muestran las credenciales.
  const f = useFormulario<EstadoFormularioCuenta>({
    accion,
    onListo: () => {},
    validar: (fd) => {
      const v = valoresDe(fd, [
        "empresaId",
        "cuentaId",
        "rol",
        "correo",
        "personaId",
        ...CAMPOS_PERSONA,
      ]);
      const cuenta = erroresZod(
        modo.tipo === "crear" ? crearCuentaSchema : asignarPersonaSchema,
        v,
      );
      const persona = v.personaId
        ? {}
        : origen === "existente"
          ? { personaId: "Elige a una persona del personal." }
          : erroresZod(personaSchema, v);
      return { ...cuenta, ...persona };
    },
  });
  const { estado, pendiente } = f;
  const e = f.errores;

  if (estado.credenciales) {
    return (
      <div className="flex flex-col gap-4 p-6">
        <Credenciales
          correo={estado.credenciales.correo}
          clave={estado.credenciales.clave}
        />
        <button
          type="button"
          onClick={onListo}
          className={`${boton.primario} self-end`}
        >
          Listo, ya la copié
        </button>
      </div>
    );
  }

  return (
    <form {...f.form}>
      {modo.tipo === "asignar" && (
        <input type="hidden" name="cuentaId" value={modo.cuentaId} />
      )}
      {modo.tipo === "crear" && (
        <input type="hidden" name="empresaId" value={modo.empresaId ?? ""} />
      )}

      <div className="grid gap-5 p-6 sm:grid-cols-2">
        {modo.tipo === "crear" && (
          <Campo id="rol" label="Rol" error={e.rol}>
            <select
              id="rol"
              name="rol"
              defaultValue={modo.roles[0]?.valor}
              className={campo}
              aria-invalid={e.rol ? true : undefined}
            >
              {modo.roles.map((r) => (
                <option key={r.valor} value={r.valor}>
                  {r.etiqueta}
                </option>
              ))}
            </select>
          </Campo>
        )}
        <Campo
          id="correo"
          label="Correo para ingresar"
          error={e.correo}
          ayuda="La contraseña la genera Mantify."
          ancho={modo.tipo === "asignar"}
        >
          <input
            id="correo"
            name="correo"
            type="email"
            autoComplete="off"
            maxLength={160}
            defaultValue={modo.tipo === "asignar" ? modo.correo : undefined}
            placeholder="nombre@empresa.pe"
            className={campo}
            aria-invalid={e.correo ? true : undefined}
          />
        </Campo>

        <fieldset className="sm:col-span-2">
          <legend className={etiqueta}>Persona</legend>
          {modo.tipo === "crear" && (
            <div
              className="mb-4 inline-flex rounded-[10px] border border-border bg-surface-2/60 p-1 text-sm"
              role="radiogroup"
            >
              {(
                [
                  ["nueva", "Registrar persona nueva"],
                  [
                    "existente",
                    `Elegir del personal (${personasLibres.length})`,
                  ],
                ] as const
              ).map(([valor, texto]) => (
                <button
                  key={valor}
                  type="button"
                  role="radio"
                  aria-checked={origen === valor}
                  disabled={
                    valor === "existente" && personasLibres.length === 0
                  }
                  onClick={() => setOrigen(valor)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all disabled:opacity-50 ${
                    origen === valor
                      ? "bg-surface text-fg shadow-[0_1px_2px_rgb(35_40_32/0.12)]"
                      : "text-muted hover:text-fg"
                  }`}
                >
                  {texto}
                </button>
              ))}
            </div>
          )}

          {origen === "existente" ? (
            <div>
              <label htmlFor="personaId" className="sr-only">
                Persona del personal
              </label>
              <select
                id="personaId"
                name="personaId"
                defaultValue=""
                className={campo}
                aria-invalid={e.personaId ? true : undefined}
              >
                <option value="">
                  {personasLibres.length === 0
                    ? "No hay personal activo sin cuenta"
                    : "Elige una persona sin cuenta…"}
                </option>
                {personasLibres.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
              {e.personaId && (
                <p data-error className="mt-1.5 text-sm text-bad" role="alert">
                  {e.personaId}
                </p>
              )}
            </div>
          ) : (
            <>
              <input type="hidden" name="personaId" value="" />
              <CamposPersona cargos={cargos} errores={e} />
            </>
          )}
        </fieldset>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border px-6 py-4">
        {estado.error && (
          <p className="mr-auto text-sm text-bad" aria-live="polite">
            {estado.error}
          </p>
        )}
        <button
          type="submit"
          disabled={
            pendiente ||
            (modo.tipo === "asignar" && personasLibres.length === 0)
          }
          className={boton.primario}
        >
          {pendiente ? "Guardando…" : textoBoton}
        </button>
      </div>
    </form>
  );
}
