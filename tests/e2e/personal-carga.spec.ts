import { expect, test } from "@playwright/test";
import { claveDe } from "./claves";

// Personal y cuentas: las pestañas de estado (van al servidor) avisan qué cargan: «Cargando cuentas…» o
// «Cargando personal…».
const PLAN = process.env.E2E_PLAN ?? "e2e.plan@prueba.pe";
test.skip(!claveDe(PLAN), "Falta la clave del planificador E2E");

test("los filtros de cuentas y personal dicen qué están cargando", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(PLAN);
  await page.getByLabel("Contraseña", { exact: true }).fill(claveDe(PLAN));
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/inicio", { timeout: 60_000 });
  await page.goto("/personal");
  for (const [nav, pestaña, param, texto] of [
    ["Estado de las cuentas", "Inactivas", /cuentas=inactivas|ec=inactivas/, "Cargando cuentas…"],
    ["Estado del personal", "De baja", /baja/, "Cargando personal…"],
  ] as const) {
    const cargando = page.getByRole("status").filter({ hasText: texto });
    await page.getByRole("navigation", { name: nav }).getByRole("link", { name: new RegExp(`^${pestaña}`) }).click();
    await expect(cargando).toBeVisible();
    await expect(cargando).toBeHidden({ timeout: 15_000 });
    await expect(page).toHaveURL(param);
  }
});
