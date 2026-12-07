// Cargos dentro de «Catálogos y Cargos» (grupo Personal, solo planificador y gerente): el planificador crea
// y desactiva; el cargo sale en Personal.
import { expect, test } from "@playwright/test";
import { claveDe } from "./claves";

const PLAN = process.env.E2E_PLAN ?? "e2e.plan@prueba.pe";
test.skip(!claveDe(PLAN), "Faltan las claves E2E_CLAVE_*");

test("cargos: crear, repetido y desactivar desde Catálogos", async ({ page }) => {
  // Cada corrida deja su cargo (no se borran). El número baja con el tiempo y empieza en «0»: el más nuevo
  // se ordena primero y siempre sale en la página 1, sin importar cuántos queden de corridas anteriores.
  const nombre = `0 Cargo E2E ${9_999_999_999 - Math.floor(Date.now() / 1000)}`;
  await page.goto("/login");
  await page.getByLabel("Correo").fill(PLAN);
  await page.getByLabel("Contraseña", { exact: true }).fill(claveDe(PLAN));
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/inicio", { timeout: 60_000 });

  // El enlace viejo /cargos lleva a Catálogos y Cargos con Cargos elegido.
  await page.goto("/cargos");
  await page.waitForURL(/\/catalogos\?c=cargos/);
  await expect(page.getByRole("heading", { name: "Catálogos y Cargos", level: 1 })).toBeVisible();
  const menu = page.getByRole("navigation", { name: "Catálogos" });
  await expect(menu.getByRole("button", { name: "Cargos" })).toHaveAttribute("aria-current", "page");
  await menu.getByRole("button", { name: "Ubicaciones" }).click();
  await expect(page).toHaveURL(/c=ubicaciones/);
  await menu.getByRole("button", { name: "Cargos" }).click();
  await expect(page).toHaveURL(/c=cargos/);
  await page.getByRole("button", { name: "Nuevo", exact: true }).first().click();
  let dlg = page.getByRole("dialog");
  await dlg.getByLabel("Nombre").fill(nombre);
  await dlg.getByRole("button", { name: "Crear", exact: true }).click();
  await expect(dlg).toBeHidden();
  // Mismo aviso flotante que el resto de módulos (src/shared/ui/avisos.tsx).
  await expect(page.getByRole("status").filter({ hasText: "Elemento creado." })).toBeVisible();
  const fila = page.locator("tbody tr", { hasText: nombre });
  await expect(fila).toBeVisible();
  // Se ve sin recargar (React Query) y la búsqueda lo encuentra.
  await page.getByRole("searchbox").fill(nombre);
  await expect(page.locator("tbody tr:visible")).toHaveCount(1);
  await expect(page).toHaveURL(/q=/);

  // Repetido (sin contar mayúsculas ni tildes): no se crea.
  await page.getByRole("button", { name: "Nuevo", exact: true }).first().click();
  dlg = page.getByRole("dialog");
  await dlg.getByLabel("Nombre").fill(nombre.toUpperCase());
  await dlg.getByRole("button", { name: "Crear", exact: true }).click();
  await expect(dlg.getByText(/Ya existe un cargo con ese nombre/)).toBeVisible();
  await dlg.getByRole("button", { name: "Cancelar" }).click();

  // Sale en el formulario de Personal; desactivado ya no.
  await page.goto("/personal");
  await page.getByRole("button", { name: "Nueva persona" }).click();
  const persona = page.getByRole("dialog", { name: "Nueva persona" });
  await expect(persona.getByLabel("Cargo", { exact: true }).locator("option", { hasText: nombre })).toHaveCount(1);
  await persona.getByRole("button", { name: "Cancelar" }).click();

  await page.goto("/catalogos?c=cargos");
  await fila.getByRole("button", { name: "Desactivar" }).click();
  await page.getByRole("button", { name: "Sí, desactivar" }).click();
  await expect(fila).toContainText("Inactivo");
  await page.goto("/personal");
  await page.getByRole("button", { name: "Nueva persona" }).click();
  await expect(persona.getByLabel("Cargo", { exact: true }).locator("option", { hasText: nombre })).toHaveCount(0);
});

test("cargos: el técnico no los ve en Catálogos y Cargos", async ({ page }) => {
  const TEC = process.env.E2E_TEC ?? "e2e.tec@prueba.pe";
  test.skip(!claveDe(TEC), "Falta la clave del técnico E2E");
  await page.goto("/login");
  await page.getByLabel("Correo").fill(TEC);
  await page.getByLabel("Contraseña", { exact: true }).fill(claveDe(TEC));
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 60_000 });
  await page.goto("/catalogos?c=cargos");
  await page.waitForURL((u) => !u.search.includes("cargos"));
  const menu = page.getByRole("navigation", { name: "Catálogos" });
  await expect(menu.getByRole("button", { name: "Ubicaciones" })).toBeVisible();
  await expect(menu.getByRole("button", { name: "Cargos" })).toHaveCount(0);
  // El GET tampoco los entrega.
  const r = await page.request.get("/api/catalogos?c=cargos");
  expect(r.status()).toBe(403);
});
