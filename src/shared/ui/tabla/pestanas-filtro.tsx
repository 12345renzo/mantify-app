"use client";

// Pestañas de un filtro de tabla compartida (Todas / Activas / …), con el diseño de FiltroEstado. No navegan:
// cambian la consulta y la tabla muestra su propia píldora mientras llega la página.
export function PestanasFiltro<V extends string>({
  etiqueta,
  opciones,
  actual,
  alElegir,
}: {
  etiqueta: string;
  opciones: readonly (readonly [V, string])[];
  actual: V;
  alElegir: (valor: V) => void;
}) {
  return (
    <nav
      aria-label={etiqueta}
      className="grid w-full auto-cols-fr grid-flow-col rounded-lg border border-border p-1 sm:inline-flex sm:w-auto"
    >
      {opciones.map(([valor, texto]) => (
        <button
          key={valor}
          type="button"
          onClick={() => alElegir(valor)}
          aria-current={actual === valor ? "page" : undefined}
          className={`min-h-11 rounded-md px-3 py-1.5 text-sm font-medium transition-colors sm:min-h-0 ${
            actual === valor ? "bg-primary-soft text-fg" : "text-muted hover:text-fg"
          }`}
        >
          {texto}
        </button>
      ))}
    </nav>
  );
}
