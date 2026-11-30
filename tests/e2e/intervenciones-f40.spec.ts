import { expect, test, type Locator, type Page } from "@playwright/test";
import { claveDe } from "./claves";

// Formato F-40 y V°B° en la empresa de prueba: el técnico registra el reporte completo →
// la supervisora lo observa → el técnico corrige → la supervisora da el V°B°.
const TEC = process.env.E2E_TEC ?? "e2e.tec@prueba.pe";
const SUP = process.env.E2E_SUP ?? "e2e.sup@prueba.pe";
const EQUIPO = process.env.E2E_EQUIPO_F40 ?? "E2E01";

test.skip(!claveDe(TEC) || !claveDe(SUP), "Faltan las claves E2E_CLAVE_*");

async function entrar(page: Page, correo: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(claveDe(correo));
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/inicio");
  await page.waitForLoadState("networkidle");
}

async function ir(page: Page, url: string) {
  await page.goto(url);
  await page.waitForLoadState("networkidle");
}

// Hora local de Lima, n minutos atrás, en formato datetime-local.
function hace(min: number) {
  return new Date(Date.now() - min * 60_000 - 5 * 3_600_000).toISOString().slice(0, 16);
}

// Elige la opción que contiene el texto (los nombres de catálogo llevan sufijos).
async function elegir(select: Locator, texto: string) {
  const valor = await select.locator("option", { hasText: texto }).first().getAttribute("value");
  await select.selectOption(valor ?? "");
}

// Guarda; si la base avisa de un cruce con corridas anteriores, lo confirma y guarda de nuevo.
async function guardar(dlg: Locator) {
  await dlg.getByRole("button", { name: "Guardar" }).click();
  try {
    await dlg.locator('input[name="confirmarCruce"]').waitFor({ state: "visible", timeout: 8_000 });
  } catch {
    return; // se guardó sin aviso de cruce
  }
  await dlg.locator('input[name="confirmarCruce"]').check();
  await dlg.getByRole("button", { name: "Guardar" }).click();
}

test("F-40: registrar → observar → corregir → V°B°", async ({ page }) => {
  // Hora distinta en cada corrida (el duplicado equipo + motivo + hora bloquea).
  const inicio = 600 + (Date.now() % 3_000);

  // 1. El técnico registra el reporte completo.
  await entrar(page, TEC);
  await ir(page, "/intervenciones");
  await page.getByRole("button", { name: "Intervención" }).click();
  const dlg = page.getByRole("dialog", { name: /Registro de intervención/ });
  await elegir(dlg.getByLabel("Código"), EQUIPO);
  await dlg.getByLabel("3. Fecha y hora de parada").fill(hace(inicio));
  await dlg.getByLabel("4. Horómetro o km (parada)").fill("1");
  await dlg.getByLabel("5. Fecha y hora de salida").fill(hace(inicio - 60));
  await dlg.getByLabel("6. Horómetro o km (salida)").fill("2");
  await elegir(dlg.getByLabel("8. Motivo de parada"), "MCI");
  await dlg.getByLabel("Motor E2E").check();
  await elegir(dlg.getByLabel("11. Lugar de intervención"), "Campo E2E");
  await elegir(dlg.getByLabel("14. Proyecto / frente de trabajo"), "Frente E2E");
  await elegir(dlg.getByLabel("12. Responsable de la parada"), "Mantenimiento E2E");
  await elegir(dlg.getByLabel("13. Responsable de la demora"), "Logística E2E");
  await dlg.getByLabel("Tarea 1", { exact: true }).fill("Cambio de manguera E2E");
  await elegir(dlg.getByLabel("V°B° · Supervisor que valida"), "Sara Supervisora E2E");
  await expect(dlg.getByLabel("10. Tiempo real de la intervención (h)")).toHaveValue("1");
  await guardar(dlg);
  await page.waitForURL(/\/intervenciones\/[0-9a-f-]{36}$/);
  const url = page.url();
  await expect(page.getByText("V°B° pendiente").first()).toBeVisible();
  await expect(page.getByRole("cell", { name: "Cambio de manguera E2E" })).toBeVisible();
  // El técnico no valida su propio reporte.
  await expect(page.getByRole("button", { name: "Dar V°B°" })).toHaveCount(0);

  // 2. La supervisora asignada lo observa (la nota es obligatoria).
  await entrar(page, SUP);
  await ir(page, url);
  await page.getByRole("button", { name: "Dar V°B°" }).click();
  let vb = page.getByRole("dialog", { name: "V°B° Jefe / Supervisor" });
  await vb.getByRole("button", { name: "Observar" }).click();
  await expect(vb.getByText(/mínimo 5 caracteres/)).toBeVisible();
  await vb.getByLabel("Observaciones").fill("Falta la foto del sello");
  await vb.getByRole("button", { name: "Observar" }).click();
  await expect(vb).toBeHidden();
  await expect(page.getByText("Falta la foto del sello").first()).toBeVisible();

  // 3. El técnico corrige: vuelve a V°B° pendiente.
  await entrar(page, TEC);
  await ir(page, url);
  await page.getByRole("button", { name: "Editar" }).click();
  const ed = page.getByRole("dialog", { name: "Editar reporte de mantenimiento" });
  await ed.getByLabel("16. Observaciones generales").fill("Sello cambiado");
  await guardar(ed);
  await expect(ed).toBeHidden();
  await expect(page.getByText("V°B° pendiente").first()).toBeVisible();

  // 4. La supervisora da el V°B° con su firma.
  await entrar(page, SUP);
  await ir(page, url);
  await page.getByRole("button", { name: "Dar V°B°" }).click();
  vb = page.getByRole("dialog", { name: "V°B° Jefe / Supervisor" });
  await vb.getByRole("button", { name: "Dar V°B°" }).click();
  await expect(vb).toBeHidden();
  await expect(page.getByText("V°B° aprobado").first()).toBeVisible();
  await expect(page.getByText("V°B° Jefe / Supervisor")).toBeVisible();
});
