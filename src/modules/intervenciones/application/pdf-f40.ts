// PDF del formato F-40 (código de la empresa, p. ej. SGIF-FOR-MTTO-40) con el diseño del modelo (cortes/pdf/intervencion.pdf): encabezado con el
// logo y el nombre de la empresa, bloques con cabecera azul oscuro, casillas con X, 12 tareas, 10 materiales,
// firmas y, en páginas aparte, los anexos de dos fotos por fila. Cada página lleva su pie con el número.
import {
  A4,
  DocumentoPdf,
  anchoTexto,
  envolver,
  imagenPdf,
  type Rgb,
} from "@/shared/exportar/pdf-documento";
import {
  RESPONSABLES_DEMORA,
  RESPONSABLES_PARADA,
} from "../domain/responsables";
import type { IntervencionDetalle } from "./repositorios";

export type CabeceraF40 = {
  empresa: string;
  // Código del formato que carga la empresa (Códigos de operaciones), p. ej. SGIF-FOR-MTTO-40.
  codigo: string;
  logo: Uint8Array | null;
  // Vista previa (aún sin guardar): sin firmas; en su lugar, el aviso de cuándo se firma.
  vistaPrevia?: boolean;
};
// Opciones de la empresa para dibujar las casillas de 8 y 9 (sin ellas, se escribe lo marcado).
export type CatalogosF40 = {
  motivos: { codigo: string; nombre: string }[];
  sistemas: { nombre: string }[];
};

const M = 28;
const ANCHO = A4.ancho - 2 * M;
const PIE = 22; // espacio reservado para el pie de página
const SEP = 4; // separación entre bloques
const ALTO = 13; // alto de las filas de datos y casillas
const VIGENTE = "05/07/2025"; // vigencia del formato, como en el modelo
const AZUL: Rgb = [0.11, 0.17, 0.29];
const CELESTE: Rgb = [0.86, 0.89, 0.94];
const BLANCO: Rgb = [1, 1, 1];
const ROJO: Rgb = [0.8, 0.1, 0.1];
const GRIS: Rgb = [0.45, 0.45, 0.45];
const nf = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });
const fecha = (t: string | null) => {
  if (!t) return "";
  const [d, h] = t.replace("T", " ").split(" ");
  const [a, m, dd] = d.split("-");
  return `${dd}/${m}/${a}${h ? ` ${h.slice(0, 5)}` : ""}`;
};
const VB = {
  APROBADO: "V°B° aprobado",
  PENDIENTE: "V°B° pendiente",
  OBSERVADO: "V°B° observado",
} as const;
const ETAPA = { ANTES: "ANTES", DURANTE: "DURANTE", DESPUES: "DESPUÉS" } as const;

const PRIMEROS = ["PM1", "PM2", "PM3", "PM4", "MCI", "MCP"];
const orden = (codigo: string) => {
  const k = PRIMEROS.indexOf(codigo);
  return k === -1 ? PRIMEROS.length : k;
};

type Celda = {
  texto?: string;
  fondo?: Rgb;
  negrita?: boolean;
  tam?: number;
  centro?: boolean;
  color?: Rgb;
};

export function pdfF40(
  i: IntervencionDetalle,
  cabecera: CabeceraF40,
  archivos: Map<string, Uint8Array>,
  catalogos?: CatalogosF40,
): Uint8Array {
  const d = new DocumentoPdf();
  let pag = d.nuevaPagina();
  let y = A4.alto - M;

  // Si lo que sigue no entra, continúa en otra página.
  const espacio = (alto: number) => {
    if (y - alto < M + PIE) {
      pag = d.nuevaPagina();
      y = A4.alto - M;
    }
  };
  // El texto siempre queda dentro de su celda: primero se achica la letra (hasta 4,5 pt) para que entre
  // cada palabra y luego para que entren las líneas; recién ahí se corta.
  const celda = (x: number, w: number, h: number, c: Celda = {}) => {
    if (c.fondo) d.relleno(pag, x, y - h, w, h, c.fondo);
    d.recuadro(pag, x, y - h, w, h, 0.55);
    if (!c.texto) return;
    const util = w - 5;
    const caben = (t: number) => Math.max(1, Math.floor((h - 1) / (t + 1.2)));
    let tam = c.tam ?? 7;
    const palabras = c.texto.split(/\s+/);
    while (
      tam > 4.5 &&
      (palabras.some((p) => anchoTexto(p, tam, c.negrita) > util) ||
        envolver(c.texto, util, tam, c.negrita).length > caben(tam))
    ) {
      tam -= 0.25;
    }
    const lineas = envolver(c.texto, util, tam, c.negrita).slice(0, caben(tam));
    const inicio = y - h / 2 + ((lineas.length - 1) * (tam + 1.2)) / 2 - tam * 0.35;
    lineas.forEach((l, k) => {
      const ancho = anchoTexto(l, tam, c.negrita);
      const tx = c.centro ? x + Math.max(2.5, (w - ancho) / 2) : x + 2.5;
      d.texto(pag, tx, inicio - k * (tam + 1.2), l, tam, c.negrita, c.color);
    });
  };
  // Fila de celdas [ancho, contenido]; los anchos son fracciones de ANCHO.
  const fila = (h: number, celdas: [number, Celda][], x0 = M, total = ANCHO) => {
    espacio(h);
    let x = x0;
    for (const [f, c] of celdas) {
      celda(x, total * f, h, c);
      x += total * f;
    }
    y -= h;
  };
  const banda = (texto: string, h = 13) =>
    fila(h, [[1, { texto, fondo: AZUL, color: BLANCO, negrita: true, centro: true }]]);
  const etiqueta = (texto: string): Celda => ({
    texto,
    fondo: CELESTE,
    negrita: true,
    tam: 6.5,
  });
  const valor = (texto: string): Celda => ({ texto, centro: true, tam: 7 });
  // Alto de una fila de tabla: crece a dos líneas si el texto más largo no entra en una (como el modelo).
  const altoFila = (textos: [string, number][], tam: number) =>
    textos.some(([t, f]) => envolver(t, ANCHO * f - 5, tam).length > 1) ? 18 : 11;
  const marca = (si: boolean): Celda => ({
    texto: si ? "X" : "",
    negrita: true,
    centro: true,
    tam: 8,
  });

  // Casillas «opción | X» en filas de `porFila`, con la etiqueta a la izquierda (solo en la primera fila).
  const casillas = (
    titulo: string,
    opciones: { texto: string; marcada: boolean }[],
    porFila: number,
    otro?: string | null,
    h = ALTO,
  ) => {
    const lista = [...opciones];
    const filas: (typeof lista)[] = [];
    for (let k = 0; k < lista.length; k += porFila) filas.push(lista.slice(k, k + porFila));
    if (otro !== undefined) {
      if (!filas.length || filas[filas.length - 1].length === porFila) filas.push([]);
    }
    const anchoEtiqueta = 0.22;
    const slot = (1 - anchoEtiqueta) / porFila;
    filas.forEach((grupo, n) => {
      const celdas: [number, Celda][] = [
        [anchoEtiqueta, n === 0 ? etiqueta(titulo) : { fondo: CELESTE }],
      ];
      for (const o of grupo) {
        celdas.push([slot * 0.74, { texto: o.texto.toUpperCase(), centro: true, tam: 5.8 }]);
        celdas.push([slot * 0.26, marca(o.marcada)]);
      }
      let usados = grupo.length;
      if (n === filas.length - 1 && otro !== undefined) {
        celdas.push([slot * (porFila - usados), {
          texto: `OTRO: ${otro ?? ""}`,
          negrita: true,
          tam: 6,
        }]);
        usados = porFila;
      }
      if (usados < porFila) celdas.push([slot * (porFila - usados), {}]);
      fila(h, celdas);
    });
  };

  // 1. Encabezado: logo | SISTEMA DE GESTIÓN {EMPRESA} - REPORTE DE MANTENIMIENTO | formato y versión.
  {
    const h = 48;
    const wLogo = 120;
    const wDer = 120;
    d.recuadro(pag, M, y - h, ANCHO, h, 0.55);
    d.linea(pag, M + wLogo, y, M + wLogo, y - h, 0.55);
    d.linea(pag, M + ANCHO - wDer, y, M + ANCHO - wDer, y - h, 0.55);
    const celdaTexto = (t: string, x0: number, w: number, tam: number) => {
      const lineas = envolver(t, w - 16, tam, true).slice(0, 3);
      const top = y - h / 2 + ((lineas.length - 1) * (tam + 2)) / 2 - tam * 0.35;
      lineas.forEach((l, k) =>
        d.texto(pag, x0 + (w - anchoTexto(l, tam, true)) / 2, top - k * (tam + 2), l, tam, true),
      );
    };
    const img = cabecera.logo ? imagenPdf(cabecera.logo) : null;
    if (img) d.imagen(pag, d.agregarImagen(img), M + 6, y - h + 5, wLogo - 12, h - 10);
    else celdaTexto(cabecera.empresa, M, wLogo, 8);
    celdaTexto(
      `SISTEMA DE GESTIÓN ${cabecera.empresa.toUpperCase()} - REPORTE DE MANTENIMIENTO`,
      M + wLogo,
      ANCHO - wLogo - wDer,
      9.5,
    );
    const x = M + ANCHO - wDer;
    for (const [k, [t, tam, neg]] of (
      [
        [cabecera.codigo, 7.5, true],
        [`VIGENTE DESDE: ${VIGENTE}`, 6, false],
        ["Versión: 00", 6, false],
      ] as const
    ).entries()) {
      const ty = y - 11 - k * 16;
      d.texto(pag, x + (wDer - anchoTexto(t, tam, neg)) / 2, ty, t, tam, neg);
      if (k < 2) d.linea(pag, x, y - 16 - k * 16, x + wDer, y - 16 - k * 16, 0.55);
    }
    y -= h + SEP;
  }

  // Código, flota y N° de reporte.
  fila(ALTO + 1, [
    [0.12, etiqueta("CÓDIGO:")],
    [0.2, { texto: i.equipo, negrita: true, centro: true, tam: 7.5 }],
    [0.1, etiqueta("FLOTA:")],
    [0.24, valor(i.flota.toUpperCase())],
    [0.16, { ...etiqueta("N° DE REPORTE:"), color: ROJO }],
    [0.18, { texto: i.codigo, negrita: true, centro: true, tam: 8.5, color: ROJO }],
  ]);
  y -= SEP;

  // 3–6. Inicio y fin.
  fila(ALTO, [
    [0.5, { texto: "INICIO DE INTERVENCIÓN", fondo: AZUL, color: BLANCO, negrita: true, centro: true }],
    [0.5, { texto: "FIN DE INTERVENCIÓN", fondo: AZUL, color: BLANCO, negrita: true, centro: true }],
  ]);
  fila(ALTO, [
    [0.24, etiqueta("FECHA Y HORA DE PARADA")],
    [0.26, valor(fecha(i.inicio))],
    [0.24, etiqueta("FECHA Y HORA DE SALIDA")],
    [0.26, valor(fecha(i.fin))],
  ]);
  fila(ALTO, [
    [0.24, etiqueta("HORÓMETRO O KILOMETRAJE")],
    [0.26, valor(nf.format(i.horometroInicio))],
    [0.24, etiqueta("HORÓMETRO O KILOMETRAJE")],
    [0.26, valor(i.horometroFin === null ? "" : nf.format(i.horometroFin))],
  ]);
  y -= SEP;

  // 7–9. Tipo, motivo y sistema.
  casillas(
    "TIPO DE PARADA",
    [
      { texto: "Planificada", marcada: i.tipoParada === "PLANIFICADA" },
      { texto: "No planificada", marcada: i.tipoParada === "NO_PLANIFICADA" },
      { texto: "Otros", marcada: i.tipoParada === "OTROS" },
    ],
    3,
  );
  if (catalogos?.motivos.length) {
    const otros = i.motivoCodigo === "OTROS";
    casillas(
      "MOTIVO DE PARADA",
      [...catalogos.motivos]
        .filter((m) => m.codigo !== "OTROS")
        // Como el modelo: primero los preventivos y correctivos, luego el resto.
        .sort((a, b) => orden(a.codigo) - orden(b.codigo) || a.codigo.localeCompare(b.codigo))
        .map((m) => ({
          // Como el modelo: el código (PM1, MCI, ENGRASE…); el nombre completo no entra en la casilla.
          texto: m.codigo,
          marcada: m.codigo === i.motivoCodigo,
        })),
      6,
      otros ? (i.motivoOtro ?? i.motivo) : null,
    );
  } else {
    fila(ALTO, [
      [0.22, etiqueta("MOTIVO DE PARADA")],
      [0.78, { texto: `${i.motivoCodigo} — ${i.motivo}${i.motivoOtro ? ` (${i.motivoOtro})` : ""}` }],
    ]);
  }
  const marcados = new Set(i.sistemas.filter((s) => s.sistemaId).map((s) => s.nombre));
  const sistemaOtro = i.sistemas.find((s) => s.sistemaId === null)?.nombre ?? null;
  if (catalogos?.sistemas.length) {
    casillas(
      "SISTEMA",
      catalogos.sistemas.map((s) => ({ texto: s.nombre, marcada: marcados.has(s.nombre) })),
      5,
      sistemaOtro,
    );
  } else {
    fila(ALTO, [
      [0.22, etiqueta("SISTEMA")],
      [0.78, { texto: i.sistemas.map((s) => s.nombre).join(", ") }],
    ]);
  }
  y -= SEP;

  // 10–14. Tiempo, lugar, responsables y proyecto.
  fila(ALTO, [
    [0.3, etiqueta("TIEMPO REAL DE LA INTERVENCIÓN (H)")],
    [0.12, valor(i.horasReales === null ? "" : nf.format(i.horasReales))],
    [0.2, etiqueta("LUGAR DE INTERVENCIÓN")],
    [0.38, valor((i.lugar ?? "").toUpperCase())],
  ]);
  casillas(
    "RESPONSABLE DE LA PARADA",
    Object.entries(RESPONSABLES_PARADA)
      .filter(([k]) => k !== "OTROS")
      .map(([k, t]) => ({ texto: t, marcada: i.areaParada === k })),
    5,
    i.areaParada === "OTROS" ? i.areaParadaOtro : null,
  );
  casillas(
    "RESPONSABLE DE LA DEMORA",
    Object.entries(RESPONSABLES_DEMORA)
      .filter(([k]) => k !== "OTROS")
      .map(([k, t]) => ({ texto: t, marcada: i.areaDemora === k })),
    5,
    i.areaDemora === "OTROS" ? i.areaDemoraOtro : null,
  );
  fila(ALTO, [
    [0.22, etiqueta("PROYECTO")],
    [0.78, { texto: (i.frente ?? "").toUpperCase(), tam: 7 }],
  ]);
  y -= SEP;

  // 15. Tareas (12 filas, como el formato).
  banda("DETALLES DE TRABAJOS REALIZADOS DURANTE LA INTERVENCIÓN MECÁNICA");
  const cabeceraTabla = (t: string): Celda => ({ texto: t, fondo: AZUL, color: BLANCO, negrita: true, centro: true, tam: 6.5 });
  fila(11, [
    [0.1, cabeceraTabla("ITEM")],
    [0.9, cabeceraTabla("DESCRIPCIÓN DE LA TAREA")],
  ]);
  const tareas = i.tareas.length
    ? i.tareas
    : (i.descripcion ?? "").split("\n").filter(Boolean).map((t) => ({ descripcion: t }));
  for (let k = 0; k < 12; k++) {
    const t = tareas[k]?.descripcion ?? "";
    fila(altoFila([[t, 0.9]], 6.8), [
      [0.1, { texto: String(k + 1), centro: true, tam: 6.5 }],
      [0.9, { texto: t, tam: 6.8 }],
    ]);
  }
  y -= SEP;

  // 16. Observaciones.
  banda("OBSERVACIONES GENERALES");
  fila(30, [[1, { texto: i.observaciones ?? "", tam: 7 }]]);
  y -= SEP;

  // 17. Materiales (10 filas).
  banda("MATERIALES Y/O REPUESTOS EMPLEADOS EN LA INTERVENCIÓN");
  const colsMat = [0.1, 0.42, 0.12, 0.1, 0.26];
  fila(11, ["ITEM", "MATERIALES", "CANTIDAD", "UND", "OBSERVACIONES"].map((t, k) => [colsMat[k], cabeceraTabla(t)]));
  for (let k = 0; k < 10; k++) {
    const m = i.materiales[k];
    const h = altoFila(
      [
        [m?.material ?? "", colsMat[1]],
        [m?.observacion ?? "", colsMat[4]],
      ],
      6,
    );
    fila(h, [
      [colsMat[0], { texto: String(k + 1), centro: true, tam: 6.5 }],
      [colsMat[1], { texto: m?.material ?? "", tam: 6.8 }],
      [colsMat[2], { texto: m?.cantidad === null || !m ? "" : nf.format(m.cantidad), centro: true, tam: 6.8 }],
      [colsMat[3], { texto: m?.unidad ?? "", centro: true, tam: 6.8 }],
      [colsMat[4], { texto: m?.observacion ?? "", tam: 6 }],
    ]);
  }
  y -= SEP + 4;

  // 18. Firmas: elaborado por y V°B°.
  const resp = i.firmas.find((f) => f.tipo === "RESPONSABLE");
  const sup = i.firmas.find((f) => f.tipo === "SUPERVISOR");
  const anchoFirma = (ANCHO - 16) / 2;
  const altoFirma = 13 + 13 + 13 + 42 + 13;
  espacio(altoFirma);
  const top = y;
  const previa = cabecera.vistaPrevia === true;
  const bloqueFirma = (
    x: number,
    titulo: string,
    f: IntervencionDetalle["firmas"][number] | undefined,
    nombre: string,
    pendiente: string,
    cuando: string,
  ) => {
    y = top;
    fila(13, [[1, { texto: titulo, fondo: AZUL, color: BLANCO, negrita: true, centro: true, tam: 6.5 }]], x, anchoFirma);
    fila(13, [[0.28, etiqueta("NOMBRE:")], [0.72, { texto: f?.nombre ?? nombre, tam: 7 }]], x, anchoFirma);
    // Vista previa: cargo y fecha salen de la firma, que aún no existe.
    const alGuardar = { texto: cuando, tam: 6.5, color: GRIS };
    fila(13, [[0.28, etiqueta("CARGO:")], [0.72, !f && previa ? alGuardar : { texto: f?.cargo ?? "", tam: 7 }]], x, anchoFirma);
    const bytes = f ? archivos.get(f.ruta) : undefined;
    const img = bytes ? imagenPdf(bytes) : null;
    const aviso = !f ? pendiente : img ? "" : "(firma no disponible)";
    fila(42, [[0.28, etiqueta("FIRMA:")], [0.72, { texto: aviso, centro: true, tam: 7, color: GRIS }]], x, anchoFirma);
    if (img) {
      const wx = x + anchoFirma * 0.28;
      d.imagen(pag, d.agregarImagen(img), wx + 4, y + 3, anchoFirma * 0.72 - 8, 36);
    }
    fila(13, [[0.28, etiqueta("FECHA:")], [0.72, !f && previa ? alGuardar : { texto: f ? fecha(f.fecha.slice(0, 10)) : "", tam: 7 }]], x, anchoFirma);
  };
  bloqueFirma(
    M,
    "ELABORADO POR: RESPONSABLE DE LA INTERVENCIÓN",
    resp,
    i.responsable,
    previa ? "La firma aparece al guardar la intervención" : "Sin firma",
    "Aparece al guardar",
  );
  bloqueFirma(
    M + anchoFirma + 16,
    "V°B° JEFE / SUPERVISOR DE MANTENIMIENTO",
    sup,
    i.supervisor ?? "",
    previa
      ? "La firma aparece cuando el supervisor dé el V°B°"
      : i.vbEstado === "OBSERVADO"
        ? `Observado: ${(i.vbNota ?? "").slice(0, 50)}`
        : "Pendiente de V°B°",
    "Aparece con el V°B°",
  );

  // 19. Anexos: dos fotos por fila, cuatro por página.
  const fotos = i.fotos.flatMap((f) => {
    const b = archivos.get(f.ruta);
    const img = b ? imagenPdf(b) : null;
    return img ? [{ f, img }] : [];
  });
  for (let k = 0; k < fotos.length; k += 4) {
    pag = d.nuevaPagina();
    y = A4.alto - M;
    banda("ANEXOS - EVIDENCIA FOTOGRÁFICA");
    const w = ANCHO / 2;
    const alto = 250;
    for (let par = 0; par < 2; par++) {
      const grupo = fotos.slice(k + par * 2, k + par * 2 + 2);
      if (!grupo.length) break;
      espacio(alto + 14);
      grupo.forEach(({ img }, j) => {
        const x = M + j * w;
        d.recuadro(pag, x, y - alto, w, alto, 0.55);
        d.imagen(pag, d.agregarImagen(img), x + 6, y - alto + 6, w - 12, alto - 12);
      });
      if (grupo.length === 1) d.recuadro(pag, M + w, y - alto, w, alto, 0.55);
      y -= alto;
      const pie: [number, Celda][] = [];
      [0, 1].forEach((j) => {
        const x = grupo[j];
        pie.push([0.09, etiqueta(x ? `FOTO ${k + par * 2 + j + 1}` : "")]);
        pie.push([0.1, { texto: x ? ETAPA[x.f.etapa] : "", centro: true, tam: 6.5 }]);
        pie.push([0.31, { texto: x?.f.descripcion ?? "", tam: 6.5 }]);
      });
      fila(14, pie);
    }
  }

  // Pie de cada página: formato | N° | equipo | V°B° | página.
  const total = d.totalPaginas;
  const estadoVb = i.vbEstado ? VB[i.vbEstado] : "Sin V°B°";
  for (let n = 0; n < total; n++) {
    const t = `${cabecera.codigo}  |  ${i.codigo}  |  ${i.equipo}  |  ${estadoVb}  |  Página ${n + 1} de ${total}`;
    d.texto(n, (A4.ancho - anchoTexto(t, 7)) / 2, M - 8, t, 7, false, GRIS);
  }
  return d.bytes();
}
