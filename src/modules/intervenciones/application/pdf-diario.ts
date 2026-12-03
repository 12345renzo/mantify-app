// Reporte diario de mantenimiento, copia del modelo cortes/pdf/reporteDIA.pdf: mismas medidas, colores, textos y
// orden (banda oscura con título, empresa, fecha y quién lo emite; resumen del día; cada intervención con su
// detalle, tareas y observaciones; firmas del planner y del supervisor; «Pagina X de Y»).
// Las posiciones se escriben desde arriba (t = línea base medida desde el borde superior), como en el modelo.
import type { FechaISO } from "@/shared/kernel/fechas";
import {
  A4,
  DocumentoPdf,
  anchoTexto,
  envolver,
  type Rgb,
} from "@/shared/exportar/pdf-documento";
import type { Intervencion } from "./repositorios";

// Medidas del modelo (jsPDF, A4 de 595.28 de ancho).
const M = 42.5;
const DERECHA = 553.3; // borde derecho del texto alineado a la derecha
const CENTRO = 297.64;
const ANCHO_SECCION = 510;
const BANDA: Rgb = [0.059, 0.09, 0.161]; // #0F1729
const FONDO_SECCION: Rgb = [0.949, 0.961, 0.98]; // #F2F5FA
const NARANJA: Rgb = [0.706, 0.325, 0.035]; // #B45309
const TEXTO: Rgb = [0.118, 0.161, 0.231]; // #1E293B
const PIE: Rgb = [0.47, 0.47, 0.47];
const LINEA_FIRMA: Rgb = [0.388, 0.451, 0.549];
const BLANCO: Rgb = [1, 1, 1];

const X_TITULO = 48.2; // secciones, resumen y encabezado de cada intervención
const X_DETALLE = 59.5; // detalle, tareas y observaciones
const X_VALOR = 189.9; // valores del resumen
const ANCHO_DETALLE = 480;
const LINEA = 10.4; // entre líneas de un mismo bloque
// Del inicio de un bloque al siguiente (encabezado → detalle → tareas → observaciones): como en el modelo,
// depende de cuántas líneas tiene el bloque: 16.4 con una, 29.5 con dos, 42.5 con tres.
const POR_LINEA = 13.05;
const BASE_BLOQUE = 3.35;
const ANTES_DE_INTERVENCION = 4.3; // aire extra antes de cada intervención
const TOPE = 780; // última línea base de la página; más abajo va a la siguiente
const INICIO_PAGINA = 53.9; // primera línea base de las páginas siguientes

const nf = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });
const hhmm = (t: string | null) => (t ? t.slice(11, 16) : "…");
const fechaCorta = (f: FechaISO) => f.split("-").reverse().join("/");

export type CabeceraDiario = { empresa: string; emitidoPor: string | null };

export function pdfDiario(
  cabecera: CabeceraDiario,
  fecha: FechaISO,
  lista: Intervencion[],
): Uint8Array {
  const d = new DocumentoPdf();
  const intervenciones = [...lista].sort((a, b) =>
    a.inicio.localeCompare(b.inicio),
  );
  let pag = d.nuevaPagina();
  const y = (t: number) => A4.alto - t;
  const texto = (
    x: number,
    t: number,
    s: string,
    tam: number,
    negrita = false,
    color: Rgb = TEXTO,
  ) => d.texto(pag, x, y(t), s, tam, negrita, color);
  const aLaDerecha = (t: number, s: string, tam: number, color: Rgb) =>
    texto(DERECHA - anchoTexto(s, tam), t, s, tam, false, color);

  // Banda superior.
  d.relleno(pag, 0, y(79), A4.ancho, 79, BANDA);
  texto(M, 36.9, "REPORTE DIARIO DE MANTENIMIENTO", 16, true, BLANCO);
  texto(M, 56.7, cabecera.empresa, 10, false, BLANCO);
  aLaDerecha(36.9, `Fecha: ${fechaCorta(fecha)}`, 9, BLANCO);
  if (cabecera.emitidoPor) {
    aLaDerecha(56.7, `Emitido por: ${cabecera.emitidoPor}`, 9, BLANCO);
  }

  // t: línea base donde empieza lo siguiente.
  let t = 0;
  const seccion = (titulo: string, arriba: number) => {
    if (arriba + 37 > TOPE) {
      pag = d.nuevaPagina();
      arriba = INICIO_PAGINA - 14;
    }
    d.relleno(pag, M, y(arriba + 21), ANCHO_SECCION, 21, FONDO_SECCION);
    texto(X_TITULO, arriba + 13.9, titulo, 10, true, NARANJA);
    t = arriba + 36.6;
  };
  // Un bloque de líneas; si no entra en lo que queda de la página, empieza en la siguiente.
  // `siguiente`: además del bloque, lo que debe entrar con él (el encabezado no queda solo al pie).
  const bloque = (
    lineas: string[],
    x: number,
    negrita = false,
    siguiente = 0,
  ) => {
    if (t + (lineas.length - 1) * LINEA + siguiente > TOPE) {
      pag = d.nuevaPagina();
      t = INICIO_PAGINA;
    }
    lineas.forEach((l, k) => texto(x, t + k * LINEA, l, 9, negrita));
    t += lineas.length * POR_LINEA + BASE_BLOQUE;
  };
  const detalle = (s: string) =>
    bloque(envolver(s, ANCHO_DETALLE, 9), X_DETALLE);

  // Resumen del día.
  seccion("RESUMEN DEL DIA", 91);
  const cerradas = intervenciones.filter((i) => i.estado !== "ABIERTA").length;
  const abiertas = intervenciones.length - cerradas;
  const horas = intervenciones.reduce((s, i) => s + (i.duracionHoras ?? 0), 0);
  const planificadas = intervenciones.filter((i) => i.esPlanificado).length;
  const porMotivo = new Map<string, number>();
  for (const i of intervenciones) {
    porMotivo.set(i.motivoCodigo, (porMotivo.get(i.motivoCodigo) ?? 0) + 1);
  }
  const resumen: [string, string][] = [
    [
      "Intervenciones:",
      `${cerradas} ${cerradas === 1 ? "cerrada" : "cerradas"}${abiertas ? `, ${abiertas} ${abiertas === 1 ? "abierta" : "abiertas"}` : ""}`,
    ],
    ["Horas de intervencion:", `${nf.format(horas)} h`],
    [
      "Planificadas / No planificadas:",
      `${planificadas} / ${intervenciones.length - planificadas}`,
    ],
    [
      "Por motivo:",
      [...porMotivo]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([m, n]) => `${m} ${n}`)
        .join(", ") || "—",
    ],
    [
      "Equipos intervenidos:",
      String(new Set(intervenciones.map((i) => i.equipoId)).size),
    ],
  ];
  t -= 0.1;
  resumen.forEach(([etiqueta, valor], k) => {
    if (k > 0) t += 18.4;
    texto(X_TITULO, t, etiqueta, 9.5, true);
    texto(X_VALOR, t, valor, 9.5);
  });

  // Intervenciones.
  seccion("INTERVENCIONES", t + 10.4);
  if (intervenciones.length === 0) {
    bloque(["No hay intervenciones registradas este dia."], X_TITULO);
  }
  intervenciones.forEach((i, k) => {
    if (k > 0) t += ANTES_DE_INTERVENCION;
    const duracion =
      i.duracionHoras === null ? "abierta" : `${nf.format(i.duracionHoras)} h`;
    bloque(
      envolver(
        `${k + 1}. ${[i.equipo, i.flota].filter(Boolean).join(" ")} | ${i.motivoCodigo} | ${i.esPlanificado ? "Planificada" : "No planificada"} | ${hhmm(i.inicio)}-${hhmm(i.fin)} (${duracion})`,
        DERECHA - X_TITULO,
        9,
        true,
      ),
      X_TITULO,
      true,
      16.4,
    );
    const horom = `Horom.: ${nf.format(i.horometroInicio)} -> ${i.horometroFin === null ? "—" : nf.format(i.horometroFin)}`;
    detalle(
      [
        i.sistema && `Sistema: ${i.sistema}`,
        `Resp.: ${i.responsable}`,
        i.lugar,
        i.frente,
        horom,
      ]
        .filter(Boolean)
        .join(" | "),
    );
    if (i.descripcion) detalle(i.descripcion);
    if (i.observaciones) detalle(`Obs.: ${i.observaciones}`);
  });

  // Firmas: dos líneas de 184 con su etiqueta centrada debajo.
  if (t + 63.9 > TOPE) {
    pag = d.nuevaPagina();
    t = INICIO_PAGINA;
  }
  const tLinea = t + 49.55;
  // Líneas de 184 y etiquetas centradas donde las pone el modelo.
  for (const [x, centro, etiqueta] of [
    [56.75, 147.8, "Planner de mantenimiento"],
    [354.25, 448.15, "Supervisor (V.B.)"],
  ] as const) {
    d.relleno(pag, x, y(tLinea) - 0.35, 184, 0.7, LINEA_FIRMA);
    texto(centro - anchoTexto(etiqueta, 9) / 2, tLinea + 14.3, etiqueta, 9);
  }

  // Pie: «Pagina X de Y» centrado.
  for (let p = 0; p < d.totalPaginas; p++) {
    const s = `Pagina ${p + 1} de ${d.totalPaginas}`;
    d.texto(p, CENTRO - anchoTexto(s, 8) / 2, y(824.8), s, 8, false, PIE);
  }
  return d.bytes();
}
