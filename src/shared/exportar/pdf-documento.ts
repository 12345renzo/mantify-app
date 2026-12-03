// PDF de páginas libres (texto, líneas, recuadros e imágenes) sin dependencias más allá de fflate.
// El texto va sin comprimir, igual que en pdf.ts, para poder verificarlo en las pruebas.
// Imágenes: JPEG tal cual (DCTDecode) y PNG de 8 bits sin entrelazar, con su transparencia como SMask.
import { unzlibSync, zlibSync } from "fflate";
import { textoPdf } from "./pdf";

export type ImagenPdf = {
  ancho: number;
  alto: number;
  datos: Uint8Array;
  filtro: "DCTDecode" | "FlateDecode";
  color: "DeviceRGB" | "DeviceGray";
  // Canal alfa comprimido (solo PNG con transparencia real).
  alfa?: Uint8Array;
};

// Más píxeles que esto no se dibuja (protege la memoria del servidor).
const MAX_PIXELES = 6_000_000;

function leerJpeg(b: Uint8Array): ImagenPdf | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marca = b[i + 1];
    const largo = (b[i + 2] << 8) | b[i + 3];
    // SOF0, SOF1 y SOF2 (base, extendido y progresivo): ahí están el tamaño y los canales.
    if (marca >= 0xc0 && marca <= 0xc2) {
      const alto = (b[i + 5] << 8) | b[i + 6];
      const ancho = (b[i + 7] << 8) | b[i + 8];
      const canales = b[i + 9];
      if (!ancho || !alto || (canales !== 1 && canales !== 3)) return null;
      if (ancho * alto > MAX_PIXELES) return null;
      return { ancho, alto, datos: b, filtro: "DCTDecode", color: canales === 1 ? "DeviceGray" : "DeviceRGB" };
    }
    i += 2 + largo;
  }
  return null;
}

const FIRMA_PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function paeth(a: number, b: number, c: number) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

function leerPng(b: Uint8Array): ImagenPdf | null {
  if (!FIRMA_PNG.every((v, k) => b[k] === v)) return null;
  const vista = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let i = 8;
  let ancho = 0;
  let alto = 0;
  let tipo = -1;
  const idat: Uint8Array[] = [];
  while (i + 8 <= b.length) {
    const largo = vista.getUint32(i);
    const nombre = String.fromCharCode(b[i + 4], b[i + 5], b[i + 6], b[i + 7]);
    const datos = b.subarray(i + 8, i + 8 + largo);
    if (nombre === "IHDR") {
      ancho = vista.getUint32(i + 8);
      alto = vista.getUint32(i + 12);
      // Solo 8 bits por canal y sin entrelazar (lo que guarda el navegador).
      if (datos[8] !== 8 || datos[12] !== 0) return null;
      tipo = datos[9];
    } else if (nombre === "IDAT") idat.push(datos);
    else if (nombre === "IEND") break;
    i += 12 + largo;
  }
  const canales = ({ 0: 1, 2: 3, 4: 2, 6: 4 } as Record<number, number>)[tipo];
  if (!canales || !ancho || !alto || ancho * alto > MAX_PIXELES || idat.length === 0) return null;
  let crudo: Uint8Array;
  try {
    const junto = new Uint8Array(idat.reduce((s, x) => s + x.length, 0));
    let p = 0;
    for (const x of idat) {
      junto.set(x, p);
      p += x.length;
    }
    crudo = unzlibSync(junto);
  } catch {
    return null;
  }
  const fila = ancho * canales;
  if (crudo.length < alto * (fila + 1)) return null;
  const px = new Uint8Array(alto * fila);
  for (let y = 0; y < alto; y++) {
    const filtro = crudo[y * (fila + 1)];
    const ent = y * (fila + 1) + 1;
    const sal = y * fila;
    for (let x = 0; x < fila; x++) {
      const v = crudo[ent + x];
      const a = x >= canales ? px[sal + x - canales] : 0;
      const arriba = y > 0 ? px[sal - fila + x] : 0;
      const c = x >= canales && y > 0 ? px[sal - fila + x - canales] : 0;
      const pred = [0, a, arriba, (a + arriba) >> 1, paeth(a, arriba, c)][filtro];
      if (pred === undefined) return null;
      px[sal + x] = (v + pred) & 0xff;
    }
  }
  const conAlfa = tipo === 4 || tipo === 6;
  const colores = conAlfa ? canales - 1 : canales;
  const color = new Uint8Array(ancho * alto * colores);
  const alfa = conAlfa ? new Uint8Array(ancho * alto) : null;
  let opaco = true;
  for (let k = 0; k < ancho * alto; k++) {
    for (let c = 0; c < colores; c++) color[k * colores + c] = px[k * canales + c];
    if (alfa) {
      alfa[k] = px[k * canales + colores];
      if (alfa[k] !== 255) opaco = false;
    }
  }
  return {
    ancho,
    alto,
    datos: zlibSync(color),
    filtro: "FlateDecode",
    color: colores === 1 ? "DeviceGray" : "DeviceRGB",
    ...(alfa && !opaco ? { alfa: zlibSync(alfa) } : {}),
  };
}

// JPEG o PNG; cualquier otro formato (o uno dañado) devuelve null y la página sale sin esa imagen.
export function imagenPdf(bytes: Uint8Array): ImagenPdf | null {
  try {
    return leerJpeg(bytes) ?? leerPng(bytes);
  } catch {
    return null;
  }
}

export const A4 = { ancho: 595, alto: 842 };

export type Rgb = readonly [number, number, number];
const rgb = (c: Rgb) => c.map((v) => v.toFixed(3)).join(" ");

// Anchos reales de Helvetica y Helvetica-Bold (AFM, milésimas de em) para los caracteres 32–126. Con el
// promedio de antes, las MAYÚSCULAS y la negrita se salían de sus celdas.
const ANCHOS = {
  normal: [
    278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556,
    556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778,
    722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278,
    278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556,
    556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
  ],
  negrita: [
    278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556,
    556, 556, 556, 556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778,
    722, 278, 556, 722, 611, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333,
    278, 333, 584, 556, 333, 556, 611, 556, 611, 556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611,
    611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389, 280, 389, 584,
  ],
};

function anchoLetra(ch: string, negrita: boolean): number {
  if (ch === "°") return 400;
  // Las vocales con tilde y la ñ miden lo mismo que su letra base.
  const base = ch.normalize("NFD")[0] ?? ch;
  const c = base.charCodeAt(0);
  const tabla = negrita ? ANCHOS.negrita : ANCHOS.normal;
  return c >= 32 && c <= 126 ? tabla[c - 32] : 556;
}

// Ancho de un texto en Helvetica (o Helvetica-Bold) al tamaño dado, en puntos.
export function anchoTexto(t: string, tam: number, negrita = false): number {
  let total = 0;
  for (const ch of t) total += anchoLetra(ch, negrita);
  return (total * tam) / 1000;
}

// Corta un texto en líneas que entran en el ancho dado (por palabras; una palabra más larga se parte).
export function envolver(
  t: string,
  ancho: number,
  tam: number,
  negrita = false,
): string[] {
  const entra = (x: string) => anchoTexto(x, tam, negrita) <= ancho;
  const lineas: string[] = [];
  for (const parrafo of t.split(/\r?\n/)) {
    let actual = "";
    for (const palabra of parrafo.split(/\s+/).filter(Boolean)) {
      const junto = actual ? `${actual} ${palabra}` : palabra;
      if (entra(junto)) {
        actual = junto;
        continue;
      }
      if (actual) lineas.push(actual);
      actual = palabra;
      while (!entra(actual) && actual.length > 1) {
        let n = actual.length - 1;
        while (n > 1 && !entra(actual.slice(0, n))) n--;
        lineas.push(actual.slice(0, n));
        actual = actual.slice(n);
      }
    }
    lineas.push(actual);
  }
  return lineas;
}

export class DocumentoPdf {
  private paginas: string[][] = [];
  private imagenes: ImagenPdf[] = [];

  nuevaPagina(): number {
    this.paginas.push([]);
    return this.paginas.length - 1;
  }

  // Guarda la imagen una vez y devuelve su número para dibujarla en cualquier página.
  agregarImagen(img: ImagenPdf): number {
    this.imagenes.push(img);
    return this.imagenes.length - 1;
  }

  texto(
    pag: number,
    x: number,
    y: number,
    t: string,
    tam = 8,
    negrita = false,
    color?: Rgb,
  ) {
    const op = `BT /${negrita ? "F2" : "F1"} ${tam} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td ${textoPdf(t)} Tj ET`;
    this.paginas[pag].push(color ? `q ${rgb(color)} rg ${op} Q` : op);
  }

  // Rectángulo relleno (sin borde): fondos de cabeceras y etiquetas.
  relleno(pag: number, x: number, y: number, ancho: number, alto: number, color: Rgb) {
    this.paginas[pag].push(
      `q ${rgb(color)} rg ${x.toFixed(1)} ${y.toFixed(1)} ${ancho.toFixed(1)} ${alto.toFixed(1)} re f Q`,
    );
  }

  get totalPaginas() {
    return this.paginas.length;
  }

  linea(pag: number, x1: number, y1: number, x2: number, y2: number, gris = 0.6, grosor = 0.5) {
    this.paginas[pag].push(
      `${gris} G ${grosor} w ${x1.toFixed(1)} ${y1.toFixed(1)} m ${x2.toFixed(1)} ${y2.toFixed(1)} l S`,
    );
  }

  recuadro(pag: number, x: number, y: number, ancho: number, alto: number, gris = 0.6) {
    this.paginas[pag].push(
      `${gris} G 0.5 w ${x.toFixed(1)} ${y.toFixed(1)} ${ancho.toFixed(1)} ${alto.toFixed(1)} re S`,
    );
  }

  // Dibuja la imagen dentro del recuadro (x, y, ancho, alto) sin deformarla.
  imagen(pag: number, n: number, x: number, y: number, ancho: number, alto: number) {
    const img = this.imagenes[n];
    const escala = Math.min(ancho / img.ancho, alto / img.alto);
    const w = img.ancho * escala;
    const h = img.alto * escala;
    const dx = x + (ancho - w) / 2;
    const dy = y + (alto - h) / 2;
    this.paginas[pag].push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${dx.toFixed(2)} ${dy.toFixed(2)} cm /Im${n} Do Q`);
  }

  bytes(): Uint8Array {
    // Objetos: 1 catálogo, 2 páginas, 3-4 fuentes, luego las imágenes (y sus máscaras), luego página y contenido.
    const objetos: (string | { cabecera: string; datos: Uint8Array })[] = [];
    objetos.push("<< /Type /Catalog /Pages 2 0 R >>");
    objetos.push(""); // páginas: se llena al final
    objetos.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    objetos.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const refImagen: number[] = [];
    for (const img of this.imagenes) {
      let mascara = "";
      if (img.alfa) {
        objetos.push({
          cabecera: `<< /Type /XObject /Subtype /Image /Width ${img.ancho} /Height ${img.alto} /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /Length ${img.alfa.length} >>`,
          datos: img.alfa,
        });
        mascara = ` /SMask ${objetos.length} 0 R`;
      }
      objetos.push({
        cabecera: `<< /Type /XObject /Subtype /Image /Width ${img.ancho} /Height ${img.alto} /ColorSpace /${img.color} /BitsPerComponent 8 /Filter /${img.filtro}${mascara} /Length ${img.datos.length} >>`,
        datos: img.datos,
      });
      refImagen.push(objetos.length);
    }
    const xobjetos = refImagen.length
      ? ` /XObject << ${refImagen.map((r, k) => `/Im${k} ${r} 0 R`).join(" ")} >>`
      : "";
    const kids: string[] = [];
    for (const ops of this.paginas) {
      const contenido = ops.join("\n");
      objetos.push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.ancho} ${A4.alto}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xobjetos} >> /Contents ${objetos.length + 2} 0 R >>`,
      );
      kids.push(`${objetos.length} 0 R`);
      objetos.push(`<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`);
    }
    objetos[1] = `<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${kids.length} >>`;

    const partes: Uint8Array[] = [];
    let largo = 0;
    const poner = (x: string | Uint8Array) => {
      const b = typeof x === "string" ? latin1(x) : x;
      partes.push(b);
      largo += b.length;
    };
    poner("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    const posiciones: number[] = [];
    objetos.forEach((o, k) => {
      posiciones.push(largo);
      if (typeof o === "string") poner(`${k + 1} 0 obj\n${o}\nendobj\n`);
      else {
        poner(`${k + 1} 0 obj\n${o.cabecera}\nstream\n`);
        poner(o.datos);
        poner("\nendstream\nendobj\n");
      }
    });
    const xref = largo;
    let cola = `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
    for (const p of posiciones) cola += `${String(p).padStart(10, "0")} 00000 n \n`;
    cola += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    poner(cola);
    const salida = new Uint8Array(largo);
    let p = 0;
    for (const b of partes) {
      salida.set(b, p);
      p += b.length;
    }
    return salida;
  }
}

function latin1(s: string): Uint8Array {
  const b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 0xff;
  return b;
}
