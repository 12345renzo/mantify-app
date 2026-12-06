"use client";

import {
  startTransition,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
} from "react";
import type { QueryKey } from "@tanstack/react-query";
import { useForm, type FieldErrors, type Resolver } from "react-hook-form";
import type { z } from "zod";
import { useAccionModal } from "./formulario-modal";

export type Errores = Record<string, string | undefined>;

type Estado = {
  error?: string;
  exito?: string;
  ir?: string;
  aviso?: boolean;
  errores?: Errores;
};

// Primer error de cada campo, igual que el servidor (z.flattenError → path[0]).
export function erroresZod(esquema: z.ZodType, objeto: unknown): Errores {
  const r = esquema.safeParse(objeto);
  if (r.success) return {};
  const e: Errores = {};
  for (const i of r.error.issues) {
    const k = String(i.path[0] ?? "");
    if (k && !(k in e)) e[k] = i.message;
  }
  return e;
}

// Formularios de los modales con react-hook-form.
// Los campos siguen siendo nativos (con name): `validar` lee el mismo FormData que recibe la server action
// y aplica el mismo esquema Zod, así el navegador y el servidor validan exactamente igual. El servidor
// vuelve a validar todo; sus errores de campo entran con setError y se ven debajo del campo.
// Sin <form action>, React no reinicia el formulario tras un error (los <select> conservan lo elegido).
export function useFormulario<E extends Estado>({
  accion,
  onListo,
  refrescar = false,
  invalidar,
  validar,
  preparar,
  alInstante = [],
}: {
  accion: (previo: E, fd: FormData) => Promise<E>;
  onListo: () => void;
  refrescar?: boolean;
  // Llaves de React Query que esta escritura deja viejas (ver useAccionModal).
  invalidar?: readonly QueryKey[];
  validar?: (fd: FormData) => Errores;
  // Después de validar y antes de enviar (p. ej. comprimir fotos: así no se suben si algo falla).
  preparar?: (fd: FormData) => Promise<FormData>;
  // Campos que muestran su error mientras se escribe (no recién al salir del campo).
  alInstante?: string[];
}) {
  const ref = useRef<HTMLFormElement>(null);
  // Campos que el usuario ya dejó: solo esos muestran su error antes del primer envío.
  const [tocados, setTocados] = useState<ReadonlySet<string>>(new Set());
  const tocar = (n: string) =>
    setTocados((t) => (t.has(n) ? t : new Set(t).add(n)));
  const [estado, enviar, pendiente] = useAccionModal<E>(
    accion,
    onListo,
    refrescar,
    invalidar,
  );

  const resolver: Resolver = async () => {
    const f = ref.current;
    const e = f && validar ? validar(new FormData(f)) : {};
    const errors: FieldErrors = {};
    for (const [k, message] of Object.entries(e)) {
      if (message) errors[k] = { type: "validate", message };
    }
    return { values: {}, errors };
  };
  const rhf = useForm({ resolver });
  const { errors, isSubmitted } = rhf.formState;

  // Errores de campo que devolvió el servidor (código repetido, horómetro, etc.).
  useEffect(() => {
    const e = estado.errores;
    if (!e) return;
    for (const [k, message] of Object.entries(e)) {
      if (message) rhf.setError(k, { type: "server", message });
    }
    irAlPrimerError(ref.current);
  }, [estado, rhf]);

  // Antes de enviar se muestran solo los errores de los campos que ya se dejaron; después, todos.
  const errores: Errores = {};
  for (const [k, v] of Object.entries(errors)) {
    if (isSubmitted || tocados.has(k)) {
      errores[k] = typeof v?.message === "string" ? v.message : undefined;
    }
  }

  const nombre = (t: EventTarget) =>
    (t as HTMLInputElement).name || (t as HTMLElement).id;

  return {
    estado,
    pendiente,
    errores,
    ref,
    form: {
      ref,
      noValidate: true,
      onSubmit: (ev: FormEvent<HTMLFormElement>) => {
        const boton = (ev.nativeEvent as SubmitEvent).submitter;
        void rhf.handleSubmit(
          async () => {
            const f = ref.current;
            if (!f) return;
            const fd = new FormData(f, boton);
            const listo = preparar ? await preparar(fd) : fd;
            startTransition(() => enviar(listo));
          },
          () => irAlPrimerError(ref.current),
        )(ev);
      },
      onBlur: (ev: FocusEvent<HTMLFormElement>) => {
        const n = nombre(ev.target);
        if (!n) return;
        tocar(n);
        void rhf.trigger();
      },
      onInput: (ev: FormEvent<HTMLFormElement>) => {
        const n = nombre(ev.target);
        if (alInstante.includes(n)) tocar(n);
        if (isSubmitted || tocados.has(n) || alInstante.includes(n)) {
          void rhf.trigger();
        }
      },
      onChange: (ev: FormEvent<HTMLFormElement>) => {
        // Selects, casillas y archivos no siempre disparan input.
        const t = ev.target as HTMLElement;
        if (t.tagName === "SELECT" || (t as HTMLInputElement).type === "checkbox") {
          tocar(nombre(t));
          void rhf.trigger();
        }
      },
    },
  };
}

// Lleva la vista al primer error del formulario (ya pintado debajo de su campo).
function irAlPrimerError(f: HTMLFormElement | null) {
  requestAnimationFrame(() => {
    const p = f?.querySelector<HTMLElement>("[data-error]");
    if (!p) return;
    p.scrollIntoView({ block: "center", behavior: "smooth" });
    const campo = p.parentElement?.querySelector<HTMLElement>(
      "input:not([type=hidden]), select, textarea",
    );
    campo?.focus({ preventScroll: true });
  });
}
