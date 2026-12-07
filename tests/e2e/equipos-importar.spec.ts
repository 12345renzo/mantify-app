// Importar equipos: se descarga la plantilla, se agregan una categoría y una ubicación nuevas en sus hojas
// y un equipo que las usa, y al subirla se guardan las tres (las nuevas con «Primera mayúscula»).
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { readFile, writeFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { claveDe } from "./claves";

const PLAN = process.env.E2E_PLAN ?? "e2e.plan@prueba.pe";
test.skip(!claveDe(PLAN), "Faltan las claves E2E_CLAVE_*");

async function entrar(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(PLAN);
  await page.getByLabel("Contraseña", { exact: true }).fill(claveDe(PLAN));
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/inicio", { timeout: 60_000 });
}

// Agrega una fila al final de una hoja (xl/worksheets/sheetN.xml), como la escribiría el usuario.
function agregarFila(zip: Record<string, Uint8Array>, hoja: number, valores: string[]) {
  const ruta = `xl/worksheets/sheet${hoja}.xml`;
  const xml = strFromU8(zip[ruta]);
  const n = (xml.match(/<row /g) ?? []).length + 1;
  const celdas = valores
    .map(
      (v, i) =>
        `<c r="${String.fromCharCode(65 + i)}${n}" t="inlineStr"><is><t>${v}</t></is></c>`,
    )
    .join("");
  zip[ruta] = strToU8(xml.replace("</sheetData>", `<row r="${n}">${celdas}</row></sheetData>`));
}

test("plantilla con categoría y ubicación nuevas → se guardan con el equipo", async ({
  page,
}, info) => {
  await entrar(page);
  await page.goto("/equipos");
  await page.getByRole("button", { name: "Importar Excel" }).click();

  const [descarga] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Descargar formato" }).click(),
  ]);
  const zip = unzipSync(await readFile(await descarga.path()));
  // Orden de la plantilla: Instrucciones, Categorías, Ubicaciones, Equipos.
  expect(strFromU8(zip["xl/workbook.xml"])).toMatch(
    /Instrucciones.*Categorías.*Ubicaciones.*Equipos/,
  );

  const id = Date.now().toString(36).toUpperCase();
  agregarFila(zip, 2, [`GRÚA E2E ${id}`, "Kilómetros"]);
  agregarFila(zip, 3, [`tajo E2E ${id}`, "Frente"]);
  agregarFila(zip, 4, [`IMP-${id}`, `grua e2e ${id}`, `TAJO e2e ${id}`, "CAT"]);
  const archivo = info.outputPath("importar.xlsx");
  await writeFile(archivo, zipSync(zip));

  await page.locator("#archivo").setInputFiles(archivo);
  const inicio = Date.now();
  await page.getByRole("button", { name: "Importar", exact: true }).click();
  await expect(page.getByText("creados")).toBeVisible();
  console.log(`importar: ${Date.now() - inicio} ms`);

  const dialogo = page.getByRole("dialog");
  await expect(dialogo.getByText(`Grúa e2e ${id.toLowerCase()}`)).toBeVisible();
  await expect(dialogo.getByText(`Tajo e2e ${id.toLowerCase()}`)).toBeVisible();
  await expect(dialogo.getByText("con error").locator("..")).toContainText("0");
  await dialogo.getByRole("button", { name: "Listo" }).click();

  await page.goto(`/equipos?q=IMP-${id}`);
  await expect(page.locator("tbody tr:visible").first()).toContainText(
    `Grúa e2e ${id.toLowerCase()}`,
  );
});
