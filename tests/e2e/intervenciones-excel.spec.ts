import { expect, test } from "@playwright/test";
import { claveDe } from "./claves";

const PLAN = process.env.E2E_PLAN ?? "e2e.plan@prueba.pe";

// Botón Excel de Intervenciones: modal con año (hasta el actual) y mes (hasta el de hoy en el año en curso).
test("Excel mensual: elige año y mes y descarga el .xlsx", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(PLAN);
  await page.getByLabel("Contraseña", { exact: true }).fill(claveDe(PLAN));
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/inicio", { timeout: 60_000 });
  await page.goto("/intervenciones");
  await page.getByRole("button", { name: "Excel", exact: true }).click();
  const modal = page.getByRole("dialog", { name: "Reporte en Excel" });
  const generar = modal.getByRole("button", { name: "Generar Excel" });
  await expect(generar).toBeDisabled();
  await expect(modal.getByLabel("Mes")).toBeDisabled();

  const hoy = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
  }).format(new Date());
  const anio = Number(hoy.slice(0, 4));
  // Opciones leídas del propio select (allTextContents sobre <option> en un <dialog> tumba la pestaña en Firefox).
  const opciones = (l: string) =>
    modal
      .getByLabel(l)
      .evaluate((s: HTMLSelectElement) =>
        [...s.options].filter((o) => !o.disabled).map((o) => o.text),
      );
  const anios = await opciones("Año");
  expect(anios[0]).toBe(String(anio));
  expect(anios.at(-1)).toBe("2026");

  await modal.getByLabel("Año").selectOption(String(anio));
  const meses = await opciones("Mes");
  expect(meses[0]).toBe("Enero");
  expect(meses).toHaveLength(Number(hoy.slice(5, 7)));
  await expect(generar).toBeDisabled();
  await modal.getByLabel("Mes").selectOption({ index: meses.length });
  await expect(generar).toBeEnabled();

  const t0 = Date.now();
  const [descarga] = await Promise.all([
    page.waitForEvent("download"),
    generar.click(),
  ]);
  console.log("ms", Date.now() - t0);
  expect(descarga.suggestedFilename()).toBe(
    `intervenciones-${hoy.slice(0, 7)}.xlsx`,
  );
  await descarga.saveAs(
    "/tmp/claude-1000/s/095676075583/scratchpad/mensual.xlsx",
  );
  await expect(modal).toBeHidden();
});
