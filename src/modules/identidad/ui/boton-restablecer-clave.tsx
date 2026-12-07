"use client";

import { useActionState, useState } from "react";
import { avisar } from "@/shared/ui/avisos";
import { boton } from "@/shared/ui/estilos";
import { Modal } from "@/shared/ui/modal";
import { Credenciales } from "./credenciales";

type Estado = {
  error?: string;
  exito?: string;
  credenciales?: { correo: string; clave: string };
};

// Clave nueva para otra cuenta: confirmación con el diseño del sistema y, al aceptar, la clave generada
// para copiarla y entregarla. La clave anterior deja de servir y la persona debe cambiarla al entrar.
export function BotonRestablecerClave({
  cuentaId,
  datos,
  accion,
}: {
  cuentaId: string;
  datos: { correo: string; rol: string; persona: string | null };
  accion: (previo: Estado, fd: FormData) => Promise<Estado>;
}) {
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
        className="rounded-md border border-warn/25 bg-warn-soft px-2 py-1 text-xs font-semibold text-warn transition-colors hover:border-warn/40"
      >
        Cambiar contraseña
      </button>
      <Modal
        abierto={abierto}
        onCerrar={() => setAbierto(false)}
        titulo="Cambiar contraseña"
        descripcion="Se genera una contraseña nueva. La actual deja de servir y su sesión abierta se cierra."
      >
        <Formulario
          key={vez}
          cuentaId={cuentaId}
          datos={datos}
          accion={accion}
          onCerrar={() => setAbierto(false)}
        />
      </Modal>
    </>
  );
}

function Formulario({
  cuentaId,
  datos,
  accion,
  onCerrar,
}: {
  cuentaId: string;
  datos: { correo: string; rol: string; persona: string | null };
  accion: (previo: Estado, fd: FormData) => Promise<Estado>;
  onCerrar: () => void;
}) {
  // El modal no se cierra al salir bien: primero se muestra la clave (no se vuelve a ver).
  const [estado, enviar, pendiente] = useActionState<Estado, FormData>(
    async (previo, fd) => {
      const r = await accion(previo, fd);
      if (r.exito) avisar(r.exito);
      return r;
    },
    {},
  );

  if (estado.credenciales) {
    return (
      <div className="flex flex-col gap-4 p-6">
        <Credenciales
          {...estado.credenciales}
          titulo="Contraseña nueva lista. Entrégasela a la persona."
        />
        <div className="flex justify-end">
          <button type="button" onClick={onCerrar} className={boton.primario}>
            Listo, ya la copié
          </button>
        </div>
      </div>
    );
  }

  return (
    <form action={enviar}>
      <input type="hidden" name="cuentaId" value={cuentaId} />
      <div className="p-6">
        <p className="text-sm">
          ¿Seguro que quieres cambiar la contraseña de esta cuenta?
        </p>
        <dl className="mt-4 grid gap-3 rounded-lg bg-surface-2 p-4 text-sm sm:grid-cols-3">
          <Dato etiqueta="Correo" valor={datos.correo} />
          <Dato etiqueta="Rol" valor={datos.rol} />
          <Dato etiqueta="Persona" valor={datos.persona ?? "—"} />
        </dl>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border px-6 py-4">
        {estado.error && (
          <p className="mr-auto text-sm text-bad" aria-live="polite">
            {estado.error}
          </p>
        )}
        <button type="button" onClick={onCerrar} className={boton.secundario}>
          Cancelar
        </button>
        <button type="submit" disabled={pendiente} className={boton.primario}>
          {pendiente ? "Generando…" : "Sí, generar contraseña"}
        </button>
      </div>
    </form>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{etiqueta}</dt>
      <dd className="mt-0.5 truncate font-medium">{valor}</dd>
    </div>
  );
}
