import type { Pagina } from "@/shared/kernel/pagina";
import type { Result } from "@/shared/kernel/result";
import type { ConsultaCatalogo } from "./esquemas";
import type { CodigoCatalogo, Valores } from "../domain/catalogos";

export type Elemento = {
  id: string;
  activo: boolean;
  // Solo los campos que declara el catálogo.
  valores: Valores;
};

export type OpcionCategoria = { id: string; nombre: string; activo: boolean };

// Una página de un catálogo + las categorías de equipo si el catálogo tiene esa columna (mismo viaje).
// `catalogo`: de cuál son las filas (mientras llega otro, la pantalla sigue mostrando estas con sus columnas).
export type ListaCatalogo = Pagina<Elemento> & {
  catalogo: CodigoCatalogo;
  categorias: OpcionCategoria[];
};

export interface CatalogosRepositorio {
  // Solo la página pedida, filtrada y ordenada en la base (RLS: su empresa).
  pagina(consulta: ConsultaCatalogo): Promise<Pagina<Elemento>>;
  // null: la del usuario (RLS).
  listar(catalogo: CodigoCatalogo, empresaId: string | null): Promise<Elemento[]>;
  crear(
    catalogo: CodigoCatalogo,
    empresaId: string,
    valores: Valores,
  ): Promise<Result<void>>;
  // RLS solo deja tocar filas de la propia empresa: otra empresa = NOT_FOUND.
  actualizar(
    catalogo: CodigoCatalogo,
    id: string,
    valores: Valores,
  ): Promise<Result<void>>;
  cambiarActivo(
    catalogo: CodigoCatalogo,
    id: string,
    activo: boolean,
  ): Promise<Result<void>>;
}
