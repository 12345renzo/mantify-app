import "server-only";
import { paginasDe } from "@/shared/kernel/pagina";

type Respuesta<F> = {
  data: F[] | null;
  error: { code?: string; message: string } | null;
  count: number | null;
};

// Una página de una tabla con `count: "exact"` y `range` (la arma `consultar`). Pedida más allá del final
// (URL vieja, o tras borrar/filtrar) se sirve la última que existe: solo en ese caso hay más viajes.
export async function paginaSegura<F>(
  consultar: (pagina: number) => PromiseLike<Respuesta<F>>,
  pagina: number,
): Promise<Respuesta<F> & { pagina: number }> {
  let r = await consultar(pagina);
  if (pagina > 1 && (r.error?.code === "PGRST103" || r.data?.length === 0)) {
    const total = r.count ?? (await consultar(1)).count ?? 0;
    pagina = paginasDe(total);
    r = await consultar(pagina);
  }
  return { ...r, pagina };
}
