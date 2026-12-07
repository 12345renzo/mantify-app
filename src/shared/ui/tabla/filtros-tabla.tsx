"use client";

import { useId, useState } from "react";
import { campo } from "../estilos";

// Búsqueda de una tabla compartida: el cuadro responde al instante; la consulta la espera quien la recibe
// (`cambiarLuego` de useConsultaUrl).
export function Buscador({
  etiqueta,
  inicial,
  alEscribir,
  ancho = "sm:w-64",
}: {
  etiqueta: string;
  ancho?: string;
  inicial: string;
  alEscribir: (q: string) => void;
}) {
  const id = useId();
  const [texto, setTexto] = useState(inicial);
  return (
    <div role="search" className={`w-full ${ancho}`}>
      <label htmlFor={id} className="sr-only">
        {etiqueta}
      </label>
      <input
        id={id}
        type="search"
        maxLength={40}
        value={texto}
        onChange={(ev) => {
          setTexto(ev.target.value);
          alEscribir(ev.target.value);
        }}
        placeholder={etiqueta}
        className={campo}
      />
    </div>
  );
}

// Filtro de lista: <select> nativo con defaultValue + onChange (Safari iOS, REQUISITOS 4.5).
export function Selector({
  etiqueta,
  inicial,
  opciones,
  alElegir,
  todos,
}: {
  etiqueta: string;
  // Texto de la opción vacía; por defecto «<etiqueta>: todos».
  todos?: string;
  inicial: string;
  opciones: { valor: string; texto: string }[];
  alElegir: (v: string) => void;
}) {
  const id = useId();
  return (
    <div className="w-full sm:w-48">
      <label htmlFor={id} className="sr-only">
        {etiqueta}
      </label>
      <select
        id={id}
        defaultValue={inicial}
        onChange={(ev) => alElegir(ev.target.value)}
        className={`${campo} min-h-11 sm:min-h-0`}
      >
        <option value="">{todos ?? `${etiqueta}: todos`}</option>
        {opciones.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.texto}
          </option>
        ))}
      </select>
    </div>
  );
}

