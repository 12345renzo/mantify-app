// Personal y cuentas: filtros por estado y pregunta antes de cerrar un formulario a medio llenar.
import { expect, test } from "@playwright/test";
import { claveDe } from "./claves";
const PLAN = process.env.E2E_PLAN ?? "e2e.plan@prueba.pe";
test("personal: filtros por estado y salir sin guardar", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(PLAN);
  await page.getByLabel("Contraseña", { exact: true }).fill(claveDe(PLAN));
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/inicio", { timeout: 60_000 });
  await page.goto("/personal");
  const fc = page.getByRole("navigation", { name: "Estado de las cuentas" });
  const fp = page.getByRole("navigation", { name: "Estado del personal" });
  await expect(fc).toBeVisible();
  const medir = async (nav: typeof fc, texto: string) => {
    const link = nav.getByRole("button", { name: texto, exact: true });
    await link.evaluate((el) => {
      (window as unknown as { t0: number }).t0 = 0;
      el.addEventListener("click", () => ((window as unknown as { t0: number }).t0 = performance.now()), { once: true });
    });
    await link.click();
    await expect(link).toHaveAttribute("aria-current", "page");
    return page.evaluate(() => performance.now() - (window as unknown as { t0: number }).t0);
  };
  for (const [nav, t] of [[fc, "Inactivas"], [fc, "Activas"], [fp, "De baja"], [fp, "Activas"], [fc, "Todas"], [fp, "Todas"]] as const) {
    // Cambia de filtro en menos de 1,5 s (medido dentro de la página, desde el clic).
    expect(await medir(nav, t)).toBeLessThan(1500);
  }
  // Cada tabla lee solo sus parámetros: el enlace compartido abre las dos con su filtro.
  await page.goto("/personal?cestado=inactivas&pestado=baja");
  await expect(fc.getByRole("button", { name: "Inactivas" })).toHaveAttribute("aria-current", "page");
  await expect(fp.getByRole("button", { name: "De baja" })).toHaveAttribute("aria-current", "page");
  // Pregunta al salir
  await page.getByRole("button", { name: "Nueva persona" }).click();
  const dlg = page.getByRole("dialog", { name: "Nueva persona" });
  // react-hook-form + el mismo Zod del servidor: los errores salen sin ir al servidor.
  await dlg.getByRole("button", { name: "Guardar persona" }).click();
  await expect(dlg.getByText("Escribe los nombres.")).toBeVisible();
  await expect(dlg.getByText("Escribe los apellidos.")).toBeVisible();
  await expect(dlg.getByText("Elige un cargo.")).toBeVisible();
  await dlg.getByLabel("Número de documento").fill("12");
  await dlg.getByLabel("Número de documento").blur();
  await expect(dlg.getByText("Entre 6 y 15 letras o números.")).toBeVisible();
  await dlg.getByLabel("Nombres").fill("Zeta");
  await page.mouse.click(4, 4);
  const q = page.getByRole("alertdialog", { name: "¿Salir sin guardar?" });
  await expect(q).toBeVisible();
  await q.getByRole("button", { name: "Seguir llenando" }).click();
  await expect(dlg.getByLabel("Nombres")).toHaveValue("Zeta");
  await dlg.getByRole("button", { name: "Cancelar" }).click();
  await expect(dlg).toBeHidden();
  await page.getByRole("button", { name: "Nueva cuenta" }).click();
  const dc = page.getByRole("dialog", { name: "Nueva cuenta" });
  await dc.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(dc.getByText("Correo no válido.")).toBeVisible();
  await dc.getByLabel("Correo para ingresar").fill("x@x.pe");
  await page.mouse.click(4, 4);
  await expect(q).toBeVisible();
  await q.getByRole("button", { name: "Salir sin guardar" }).click();
  await expect(dc).toBeHidden();
});
