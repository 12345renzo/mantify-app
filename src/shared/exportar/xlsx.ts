import { strToU8, zipSync } from "fflate";

// Date: hora "de pared" en UTC (la misma convención con la que el importador lee las fechas).
export type Celda = string | number | Date | null;
export type Hoja = {
  nombre: string;
  filas: Celda[][];
  // Formato de reporte: anchos de columna, encabezado fijo con borde, texto ajustado y filas grises alternadas.
  anchos?: number[];
};

// Excel ejecuta como fórmula un texto que empieza con = + - @ (o tab/retorno) al editarlo o al pasarlo
// a CSV: se antepone un apóstrofo para que siempre quede como texto (estándar 1 de seguridad).
export function neutralizar(t: string): string {
  return /^[=+\-@\t\r]/.test(t) ? `'${t}` : t;
}

const xml = (t: string) =>
  t
    // Caracteres de control que XML no admite (dejan el archivo dañado).
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function columna(i: number): string {
  let s = "";
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  }
  return s;
}

// Estilos (cellXfs en styles.xml): 0 normal, 1 encabezado en negrita, 2 fecha, y los del formato de reporte:
// 3 texto, 4 texto en gris, 5 fecha, 6 fecha en gris, 7 encabezado con borde.
const serial = (d: Date) => d.getTime() / 86_400_000 + 25_569;

function hojaXml({ filas, anchos }: Hoja): string {
  const cuerpo = filas
    .map((fila, r) => {
      const gris = r % 2 === 1;
      const celdas = fila
        .map((v, c) => {
          const ref = `${columna(c)}${r + 1}`;
          if (v === null || v === "") return "";
          const fecha = v instanceof Date;
          const estilo =
            r === 0
              ? anchos
                ? 7
                : 1
              : anchos
                ? (fecha ? 5 : 3) + (gris ? 1 : 0)
                : fecha
                  ? 2
                  : 0;
          const s = estilo ? ` s="${estilo}"` : "";
          if (fecha) {
            return Number.isNaN(v.getTime())
              ? ""
              : `<c r="${ref}"${s}><v>${serial(v)}</v></c>`;
          }
          if (typeof v === "number" && Number.isFinite(v)) {
            return `<c r="${ref}"${s}><v>${v}</v></c>`;
          }
          return `<c r="${ref}" t="inlineStr"${s}><is><t xml:space="preserve">${xml(neutralizar(String(v)))}</t></is></c>`;
        })
        .join("");
      return `<row r="${r + 1}">${celdas}</row>`;
    })
    .join("");
  const vista = anchos
    ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${anchos
        .map(
          (w, i) =>
            `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`,
        )
        .join("")}</cols>`
    : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${vista}<sheetData>${cuerpo}</sheetData></worksheet>`;
}

// .xlsx mínimo (texto, números, fechas y encabezado en negrita) sin dependencias: un zip con las partes de SpreadsheetML.
export function crearXlsx(hojas: Hoja[]): Uint8Array {
  const nombres = hojas.map((h, i) =>
    xml(h.nombre.replace(/[\\/?*[\]:]/g, " ").slice(0, 31) || `Hoja${i + 1}`),
  );
  const archivos: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hojas
        .map(
          (_, i) =>
            `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
        )
        .join("")}</Types>`,
    ),
    "_rels/.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    "xl/workbook.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${nombres
        .map(
          (n, i) =>
            `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`,
        )
        .join("")}</sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas
        .map(
          (_, i) =>
            `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`,
        )
        .join(
          "",
        )}<Relationship Id="rId${hojas.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    ),
    "xl/styles.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="d/m/yyyy h:mm:ss"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9D9D9"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border/><border><left/><right/><top style="medium"/><bottom style="medium"/><diagonal/></border></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="8"><xf/><xf fontId="1" applyFont="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf fillId="2" applyFill="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="164" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="164" fillId="2" applyNumberFormat="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf><xf fontId="1" borderId="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    ),
  };
  hojas.forEach((h, i) => {
    archivos[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(hojaXml(h));
  });
  return zipSync(archivos);
}
