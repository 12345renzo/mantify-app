// Módulo Cargos (solo planificador): el planificador crea y desactiva; el cargo sale en Personal.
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

  // Cargos es un módulo aparte: ya no está entre las pestañas de Catálogos.
  await page.goto("/catalogos?c=cargos");
  await expect(page.getByRole("link", { name: "Ubicaciones" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Catálogos" }).getByRole("link", { name: "Cargos" })).toHaveCount(0);
  await page.getByRole("link", { name: "Cargos" }).first().click();
  await page.waitForURL("**/cargos");
  await expect(page.getByRole("heading", { name: "Cargos", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Nuevo", exact: true }).first().click();
  let dlg = page.getByRole("dialog");
  await dlg.getByLabel("Nombre").fill(nombre);
  await dlg.getByRole("button", { name: "Crear", exact: true }).click();
  await expect(dlg).toBeHidden();
  // Mismo aviso flotante que el resto de módulos (src/shared/ui/avisos.tsx).
  await expect(page.getByRole("status").filter({ hasText: "Elemento creado." })).toBeVisible();
  const fila = page.locator("tbody tr", { hasText: nombre });
  await expect(fila).toBeVisible();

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

  await page.goto("/cargos");
  await fila.getByRole("button", { name: "Desactivar" }).click();
  await page.getByRole("button", { name: "Sí, desactivar" }).click();
  await expect(fila).toContainText("Inactivo");
  await page.goto("/personal");
  await page.getByRole("button", { name: "Nueva persona" }).click();
  await expect(persona.getByLabel("Cargo", { exact: true }).locator("option", { hasText: nombre })).toHaveCount(0);
});
