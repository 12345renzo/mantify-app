// Lectura de los GET propios desde el navegador (queryFn de React Query).
export class ErrorHttp extends Error {
  constructor(readonly estado: number) {
    super(`HTTP ${estado}`);
  }
}

export async function leerJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { cache: "no-store" });
  // Sesión vencida o revocada: al login con recarga completa a propósito (no router.push), así se
  // borra todo lo que quedó en memoria de esa cuenta.
  if (r.status === 401 && typeof window !== "undefined") {
    window.location.assign(new URL("/login", window.location.origin).href);
  }
  if (!r.ok) throw new ErrorHttp(r.status);
  return (await r.json()) as T;
}
