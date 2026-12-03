import { unzlibSync, zlibSync } from "fflate";
import { describe, expect, it } from "vitest";
import {
  DocumentoPdf,
  anchoTexto,
  envolver,
  imagenPdf,
} from "@/shared/exportar/pdf-documento";
import { crearPdf } from "@/shared/exportar/pdf";

const crc = (() => {
  const t = new Uint32Array(256).map((_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  return (b: Uint8Array) => {
    let c = 0xffffffff;
    for (const x of b) c = t[(c ^ x) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
})();

function chunk(nombre: string, datos: Uint8Array) {
  const out = new Uint8Array(12 + datos.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, datos.length);
  out.set(
    [...nombre].map((c) => c.charCodeAt(0)),
    4,
  );
  out.set(datos, 8);
  v.setUint32(8 + datos.length, crc(out.subarray(4, 8 + datos.length)));
  return out;
}

// PNG RGBA 2×2 con una fila filtrada "Sub" y otra "Paeth".
function png(): Uint8Array {
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, 2);
  v.setUint32(4, 2);
  ihdr.set([8, 6, 0, 0, 0], 8);
  // Píxeles: (10,20,30,255) (20,40,60,0) / (30,30,30,128) (40,40,40,255)
  const crudo = new Uint8Array([
    1,
    10,
    20,
    30,
    255,
    10,
    20,
    30,
    1, // Sub: el segundo píxel = diferencia con el primero
    4,
    20,
    10,
    0,
    129,
    10,
    0,
    236,
    255, // Paeth
  ]);
  const idat = zlibSync(crudo);
  const partes = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", new Uint8Array()),
  ];
  const out = new Uint8Array(partes.reduce((s, x) => s + x.length, 0));
  let p = 0;
  for (const x of partes) {
    out.set(x, p);
    p += x.length;
  }
  return out;
}

// Cabecera mínima de un JPEG con SOF0 de 640×480 a color.
const jpeg = () =>
  new Uint8Array([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11,
    0x08, 0x01, 0xe0, 0x02, 0x80, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
  ]);

const texto = (b: Uint8Array) => Buffer.from(b).toString("latin1");

describe("imágenes del PDF", () => {
  it("PNG con transparencia: deshace los filtros y separa color y alfa", () => {
    const img = imagenPdf(png());
    expect(
      img && {
        ancho: img.ancho,
        alto: img.alto,
        color: img.color,
        filtro: img.filtro,
      },
    ).toEqual({
      ancho: 2,
      alto: 2,
      color: "DeviceRGB",
      filtro: "FlateDecode",
    });
    expect([...unzlibSync(img!.datos)]).toEqual([
      10, 20, 30, 20, 40, 60, 30, 30, 30, 40, 40, 40,
    ]);
    expect([...unzlibSync(img!.alfa!)]).toEqual([255, 0, 128, 255]);
  });

  it("JPEG: lee tamaño y canales sin recomprimir; lo desconocido o dañado se omite", () => {
    const img = imagenPdf(jpeg());
    expect(
      img && {
        ancho: img.ancho,
        alto: img.alto,
        color: img.color,
        filtro: img.filtro,
      },
    ).toEqual({
      ancho: 640,
      alto: 480,
      color: "DeviceRGB",
      filtro: "DCTDecode",
    });
    expect(
      imagenPdf(new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4])),
    ).toBeNull(); // WEBP
    expect(imagenPdf(png().subarray(0, 40))).toBeNull();
  });

  it("documento: el xref apunta a cada objeto, también con imágenes binarias y máscara", () => {
    const d = new DocumentoPdf();
    const pag = d.nuevaPagina();
    const n = d.agregarImagen(imagenPdf(png())!);
    d.texto(pag, 40, 800, "Firma (Pérez)", 9, true);
    d.imagen(pag, n, 40, 700, 120, 60);
    d.nuevaPagina();
    const b = d.bytes();
    const s = texto(b);
    expect(s).toContain("/SMask");
    expect(s).toContain("/Im0 Do");
    expect(s).toContain("(Firma \\(P\xe9rez\\)) Tj");
    expect(s).toContain("/Count 2");
    const xref = Number(s.match(/startxref\n(\d+)/)![1]);
    const filas = s
      .slice(xref)
      .split("\n")
      .filter((l) => / 00000 n $/.test(l));
    filas.forEach((l, k) => {
      expect(
        s.slice(Number(l.slice(0, 10)), Number(l.slice(0, 10)) + 12),
      ).toMatch(new RegExp(`^${k + 1} 0 obj`));
    });
  });

  it("envolver: corta por palabras y respeta los saltos de línea", () => {
    // Anchos reales de Helvetica: «uno dos» mide 28,5 pt y «tres cuatro» 37,8 pt a 8 pt.
    expect(envolver("uno dos tres cuatro", 40, 8)).toEqual([
      "uno dos",
      "tres cuatro",
    ]);
    expect(envolver("a\nb", 100, 8)).toEqual(["a", "b"]);
  });

  it("anchoTexto: las mayúsculas y la negrita miden más (antes se salían de la celda)", () => {
    expect(anchoTexto("MANTENIMIENTO", 6, true)).toBeGreaterThan(
      anchoTexto("mantenimiento", 6),
    );
    expect(anchoTexto("MANTENIMIENTO", 6, true)).toBeCloseTo(50.66, 1);
    expect(anchoTexto("Ñá", 10)).toBe(anchoTexto("Na", 10));
    // Una celda de 40 pt: cada línea entra aunque sea en negrita.
    for (const l of envolver("RESPONSABLE DE LA DEMORA", 40, 6.5, true)) {
      expect(anchoTexto(l, 6.5, true)).toBeLessThanOrEqual(40);
    }
  });

  it("el PDF de tabla de antes no cambia", () => {
    const t = {
      titulo: "T",
      columnas: [{ titulo: "A", ancho: 100 }],
      filas: [["x"]],
    };
    expect(texto(crearPdf(t))).toContain("(x) Tj");
    expect(texto(crearPdf(t))).not.toContain("/XObject");
  });
});
