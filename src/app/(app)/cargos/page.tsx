import { redirect } from "next/navigation";

// Cargos ya no es un módulo aparte: vive en «Catálogos y Cargos». Los enlaces viejos llegan ahí (la página
// vuelve a revisar quién puede ver cargos).
export default function CargosPage() {
  redirect("/catalogos?c=cargos");
}
