// Pregunta al salir de un formulario: con algo escrito, clic fuera o Esc preguntan; «Cancelar» y la X cierran directo.
import { expect, test } from "@playwright/test";
import { claveDe } from "./claves";
const PLAN = process.env.E2E_PLAN ?? "e2e.plan@prueba.pe";
test("salir en equipos", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(PLAN);
  await page.getByLabel("Contraseña", { exact: true }).fill(claveDe(PLAN));
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/inicio", { timeout: 60_000 });
  await page.goto("/equipos");
  await page.getByRole("button", { name: /Nuevo equipo|Equipo/ }).first().click();
  const dlg = page.getByRole("dialog", { name: "Nuevo equipo" });
  await expect(dlg).toBeVisible();
  // Vacío: clic fuera cierra sin preguntar.
  await page.mouse.click(4, 4);
  await expect(dlg).toBeHidden();
  // Con algo escrito: pregunta; Esc vuelve; «Salir sin guardar» cierra.
  await page.getByRole("button", { name: /Nuevo equipo|Equipo/ }).first().click();
  await dlg.getByLabel("Código", { exact: true }).fill("ZZ-1");
  await page.mouse.click(4, 4);
  const q = page.getByRole("alertdialog");
  await expect(q).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(q).toBeHidden();
  await expect(dlg.getByLabel("Código", { exact: true })).toHaveValue("ZZ-1");
  await page.mouse.click(4, 4);
  await q.getByRole("button", { name: "Salir sin guardar" }).click();
  await expect(dlg).toBeHidden();
  // La X cierra sin preguntar aunque haya algo escrito.
  await page.getByRole("button", { name: /Nuevo equipo|Equipo/ }).first().click();
  await dlg.getByLabel("Código", { exact: true }).fill("ZZ-2");
  await dlg.getByRole("button", { name: "Cerrar" }).click();
  await expect(dlg).toBeHidden();
  await expect(q).toHaveCount(0);
});
