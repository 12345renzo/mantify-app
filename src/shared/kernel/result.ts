import type { DomainError } from "./errors";

export type Result<T, E = DomainError> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });

export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

// Para donde un fallo debe cortar (p. ej. el queryFn de React Query): devuelve el valor o lanza el error.
export function valor<T, E>(r: Result<T, E>): T {
  if (!r.ok) throw r.error;
  return r.value;
}
