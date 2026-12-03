import { expect, test } from "@playwright/test";
import { claveDe } from "./claves";

// Registro de intervenciones: cada cambio de filtro avisa «Cargando registros…» hasta que llega la lista.
const PLAN = process.env.E2E_PLAN ?? "e2e.plan@prueba.pe";
test.skip(!claveDe(PLAN), "Falta la clave del planificador E2E");

test("los filtros muestran «Cargando registros…» mientras llega la lista", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(PLAN);
  await page.getByLabel("Contraseña", { exact: true }).fill(claveDe(PLAN));
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/inicio", { timeout: 60_000 });
  await page.goto("/intervenciones");
  const cargando = page.getByRole("status").filter({ hasText: "Cargando registros…" });
  const motivos = page.getByLabel("Motivo");
  await motivos.waitFor();

  for (const paso of [
    () => motivos.getByRole("link", { name: "PM1", exact: true }).click(),
    () => page.getByRole("navigation", { name: "Período" }).getByRole("link", { name: "Mes" }).click(),
    async () => {
      await page.getByRole("searchbox", { name: "Buscar" }).fill("E2E");
      await page.getByRole("button", { name: "Ver", exact: true }).click();
    },
  ]) {
    const url = page.url();
    await paso();
    await expect(cargando).toBeVisible();
    await expect(cargando).toBeHidden({ timeout: 15_000 });
    expect(page.url()).not.toBe(url);
  }
  await expect(page).toHaveURL(/modo=mes/);
  await expect(page).toHaveURL(/motivo=PM1/);
  await expect(page).toHaveURL(/q=E2E/);
});
