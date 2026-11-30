// PDF del formato SGIF-FOR-MTTO-40: una hoja con el reporte y las firmas; las fotos en páginas aparte.
import {
  A4,
  DocumentoPdf,
  envolver,
  imagenPdf,
} from "@/shared/exportar/pdf-documento";
import type { IntervencionDetalle } from "./repositorios";

const M = 28; // margen
const ANCHO = A4.ancho - 2 * M;
const nf = new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 });
const hora = (t: string | null) => (t ? t.replace("T", " ") : "—");
const horas = (h: number | null) => (h === null ? "—" : `${nf.format(h)} h`);
const ETAPA = { ANTES: "Antes", DURANTE: "Durante", DESPUES: "Después" } as const;
const TIPOS = [
  ["PLANIFICADA", "Planificada"],
  ["NO_PLANIFICADA", "No planificada"],
  ["OTROS", "Otros"],
] as const;

export function pdfF40(
  i: IntervencionDetalle,
  empresa: string,
  archivos: Map<string, Uint8Array>,
): Uint8Array {
  const d = new DocumentoPdf();
  const pag = d.nuevaPagina();
  let y = A4.alto - M;

  // Encabezado: empresa | título | código, versión y número.
  const alto = 46;
  d.recuadro(pag, M, y - alto, ANCHO, alto);
  d.linea(pag, M + 150, y, M + 150, y - alto);
  d.linea(pag, M + ANCHO - 150, y, M + ANCHO - 150, y - alto);
  d.texto(pag, M + 8, y - 20, empresa.slice(0, 28), 9, true);
  d.texto(pag, M + 8, y - 34, "Mantenimiento", 7.5);
  d.texto(pag, M + 172, y - 20, "REPORTE DE MANTENIMIENTO", 12, true);
  d.texto(pag, M + 190, y - 34, "Registro de intervención", 8.5);
  d.texto(pag, M + ANCHO - 142, y - 14, "Código: SGIF-FOR-MTTO-40", 7.5, true);
  d.texto(pag, M + ANCHO - 142, y - 26, "Versión: 00", 7.5);
  d.texto(pag, M + ANCHO - 142, y - 38, `N°: ${i.codigo}`, 8.5, true);
  y -= alto + 8;

  // Fila de campos con etiqueta pequeña y valor.
  const fila = (campos: [string, string, number][], alto = 24) => {
    let x = M;
    for (const [etiqueta, valor, fraccion] of campos) {
      const w = ANCHO * fraccion;
      d.recuadro(pag, x, y - alto, w, alto);
      d.texto(pag, x + 4, y - 8, etiqueta.toUpperCase(), 5.8, true);
      const lineas = envolver(valor, w - 8, 8).slice(0, alto > 24 ? 3 : 1);
      lineas.forEach((l, k) => d.texto(pag, x + 4, y - 18 - k * 9, l, 8));
      x += w;
    }
    y -= alto;
  };
  const titulo = (t: string) => {
    y -= 6;
    d.texto(pag, M, y - 8, t.toUpperCase(), 7, true);
    y -= 12;
  };

  const motivo = `${i.motivoCodigo} — ${i.motivo}${i.motivoOtro ? ` (${i.motivoOtro})` : ""}`;
  const tipo = TIPOS.map(([k, t]) => `[${i.tipoParada === k ? "X" : " "}] ${t}`).join("   ");
  const demora =
    i.duracionHoras !== null && i.horasReales !== null
      ? Math.round((i.duracionHoras - i.horasReales) * 100) / 100
      : null;
  fila([
    ["1-2. Equipo", i.equipo, 0.34],
    ["Turno", i.turno === "NOCHE" ? "Noche" : "Día", 0.22],
    ["Estado V°B°", i.vbEstado ?? "No aplica", 0.22],
    ["Frente (14)", i.frente ?? "—", 0.22],
  ]);
  fila([
    ["3. Fecha y hora de parada", hora(i.inicio), 0.25],
    ["4. Horómetro parada", nf.format(i.horometroInicio), 0.25],
    ["5. Fecha y hora de salida", hora(i.fin), 0.25],
    ["6. Horómetro salida", i.horometroFin === null ? "—" : nf.format(i.horometroFin), 0.25],
  ]);
  fila([
    ["7. Tipo de parada", tipo, 0.5],
    ["8. Motivo de parada", motivo, 0.5],
  ]);
  fila([["9. Sistema", i.sistemas.map((s) => s.nombre).join(", ") || "—", 1]]);
  fila([
    ["10. Tiempo real", horas(i.horasReales), 0.2],
    ["Fuera de servicio", horas(i.duracionHoras), 0.2],
    ["Demora", horas(demora), 0.2],
    ["11. Lugar", i.lugar ?? "—", 0.4],
  ]);
  fila([
    ["12. Responsable de la parada", i.areaParada ?? "—", 0.5],
    ["13. Responsable de la demora", i.areaDemora ?? "—", 0.5],
  ]);

  titulo("15. Detalles de trabajos realizados");
  const tareas = i.tareas.length
    ? i.tareas
    : (i.descripcion ?? "").split("\n").filter(Boolean).map((t) => ({ descripcion: t, tecnico: null, hh: null }));
  for (const [k, t] of tareas.slice(0, 12).entries()) {
    const extra = [t.tecnico, t.hh !== null ? `${nf.format(t.hh)} HH` : null].filter(Boolean).join(" · ");
    const linea = envolver(`${k + 1}. ${t.descripcion}`, ANCHO - 130, 8)[0];
    d.texto(pag, M + 4, y - 8, linea, 8);
    if (extra) d.texto(pag, M + ANCHO - 124, y - 8, extra.slice(0, 26), 7);
    d.linea(pag, M, y - 11, M + ANCHO, y - 11, 0.85);
    y -= 12;
  }

  titulo("16. Observaciones generales");
  const obs = [i.observaciones, i.hallazgo ? `Hallazgo: ${i.hallazgo}` : null].filter(Boolean).join("\n");
  for (const l of envolver(obs || "—", ANCHO - 8, 8).slice(0, 5)) {
    d.texto(pag, M + 4, y - 8, l, 8);
    y -= 10;
  }

  titulo("17. Materiales y/o repuestos");
  const cols = [0.45, 0.1, 0.1, 0.35];
  const filaMat = (celdas: string[], negrita: boolean) => {
    let x = M;
    celdas.forEach((c, k) => {
      d.texto(pag, x + 4, y - 8, envolver(c, ANCHO * cols[k] - 8, 7.5)[0] ?? "", 7.5, negrita);
      x += ANCHO * cols[k];
    });
    d.linea(pag, M, y - 11, M + ANCHO, y - 11, 0.85);
    y -= 12;
  };
  filaMat(["Material / repuesto", "Cant.", "Und", "Observaciones"], true);
  if (i.materiales.length === 0) filaMat(["—", "", "", ""], false);
  for (const m of i.materiales.slice(0, 10)) {
    filaMat([m.material, m.cantidad === null ? "" : nf.format(m.cantidad), m.unidad ?? "", m.observacion ?? ""], false);
  }

  // 18. Firmas: elaborado por y V°B°.
  titulo("18. Firmas");
  const altoFirma = 92;
  const firma = (x: number, encabezado: string, f: IntervencionDetalle["firmas"][number] | undefined, pendiente: string) => {
    const w = ANCHO / 2 - 4;
    d.recuadro(pag, x, y - altoFirma, w, altoFirma);
    d.texto(pag, x + 6, y - 10, encabezado.toUpperCase(), 6.5, true);
    const bytes = f ? archivos.get(f.ruta) : undefined;
    const img = bytes ? imagenPdf(bytes) : null;
    if (img) d.imagen(pag, d.agregarImagen(img), x + 6, y - 66, w - 12, 50);
    else d.texto(pag, x + 6, y - 44, f ? "(firma no disponible)" : pendiente, 8);
    d.linea(pag, x + 6, y - 68, x + w - 6, y - 68, 0.4);
    d.texto(pag, x + 6, y - 78, f?.nombre ?? "—", 8, true);
    d.texto(pag, x + 6, y - 88, [f?.cargo, f ? hora(f.fecha.slice(0, 16)) : null].filter(Boolean).join(" · "), 7);
  };
  const resp = i.firmas.find((f) => f.tipo === "RESPONSABLE");
  const sup = i.firmas.find((f) => f.tipo === "SUPERVISOR");
  firma(M, "Elaborado por: responsable de la intervención", resp, "Sin firma");
  firma(
    M + ANCHO / 2 + 4,
    "V°B° Jefe / Supervisor de mantenimiento",
    sup,
    i.vbEstado === "OBSERVADO" ? `Observado: ${(i.vbNota ?? "").slice(0, 40)}` : `Pendiente: ${i.supervisor ?? "—"}`,
  );
  y -= altoFirma + 6;
  d.texto(
    pag,
    M,
    y - 8,
    i.fotos.length ? `19. Anexos: ${i.fotos.length} foto(s) en las páginas siguientes.` : "19. Anexos: sin evidencia fotográfica.",
    7,
  );

  // 19. Anexos: hasta 6 fotos, dos por fila y cuatro por página.
  const fotos = i.fotos.flatMap((f) => {
    const b = archivos.get(f.ruta);
    const img = b ? imagenPdf(b) : null;
    return img ? [{ f, img }] : [];
  });
  for (let k = 0; k < fotos.length; k += 4) {
    const p = d.nuevaPagina();
    d.texto(p, M, A4.alto - M - 10, `${i.codigo} · 19. Anexos – evidencia fotográfica`, 10, true);
    fotos.slice(k, k + 4).forEach(({ f, img }, j) => {
      const w = ANCHO / 2 - 6;
      const h = 330;
      const x = M + (j % 2) * (w + 12);
      const top = A4.alto - M - 30 - Math.floor(j / 2) * (h + 30);
      d.recuadro(p, x, top - h, w, h);
      d.imagen(p, d.agregarImagen(img), x + 4, top - h + 4, w - 8, h - 8);
      d.texto(p, x, top - h - 12, `${ETAPA[f.etapa]}${f.descripcion ? ` · ${f.descripcion}` : ""}`.slice(0, 70), 8);
    });
  }
  return d.bytes();
}
