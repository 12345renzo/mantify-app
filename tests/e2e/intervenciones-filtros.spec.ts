import { expect, test } from "@playwright/test";
import { claveDe } from "./claves";

// Registro de intervenciones: cada cambio de filtro pide solo la lista (GET) y avisa «Cargando registros…»
// hasta que llega; la URL queda compartible.
const PLAN = process.env.E2E_PLAN ?? "e2e.plan@prueba.pe";
test.skip(!claveDe(PLAN), "Falta la clave del planificador E2E");

test("los filtros muestran «Cargando registros…» mientras llega la lista", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(PLAN);
  await page.getByLabel("Contraseña", { exact: true }).fill(claveDe(PLAN));
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/inicio", { timeout: 60_000 });
  await page.goto("/intervenciones");
  const cargando = page
    .getByRole("status")
    .filter({ hasText: "Cargando registros…" });
  const motivos = page.getByLabel("Motivo");
  await motivos.waitFor();
  // Ninguna petición vuelve a pintar la página (RSC): solo GET /api/intervenciones.
  const rsc: string[] = [];
  const api: string[] = [];
  page.on("request", (r) => {
    const ruta = new URL(r.url()).pathname;
    if (r.headers()["rsc"] === "1" && ruta === "/intervenciones")
      rsc.push(r.url());
    if (ruta === "/api/intervenciones") api.push(r.url());
  });

  for (const paso of [
    () => motivos.getByRole("button", { name: "PM1", exact: true }).click(),
    () =>
      page
        .getByRole("navigation", { name: "Período" })
        .getByRole("button", { name: "Mes" })
        .click(),
    // Búsqueda automática: sale al dejar de escribir (300 ms).
    () => page.getByRole("searchbox").fill("E2E"),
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
  expect(rsc).toEqual([]);
  expect(api).toHaveLength(3);
});
