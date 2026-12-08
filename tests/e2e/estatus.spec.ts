// Estatus de equipos: crear el día, capturar con autoguardado, filtros, vista previa, 375 px,
// permisos del técnico, eliminar el borrador (E1) y cerrar / reabrir con auditoría (E2).
import { expect, test, type Browser, type Page } from "@playwright/test";
import { claveDe } from "./claves";

const PLAN = process.env.E2E_PLAN ?? "e2e.plan@prueba.pe";
const TEC = process.env.E2E_TEC ?? "e2e.tec@prueba.pe";
test.skip(!claveDe(PLAN) || !claveDe(TEC), "Faltan las claves E2E_CLAVE_*");

async function entrar(page: Page, correo: string) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(claveDe(correo));
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/inicio", { timeout: 60_000 });
}

async function nuevaPagina(browser: Browser, correo: string) {
  const page = await (await browser.newContext()).newPage();
  await entrar(page, correo);
  return page;
}

// Un día de 2019 que cambia en cada corrida: no choca con los reportes reales de la empresa de prueba.
const fechaPrueba = () => {
  const d = new Date(Date.UTC(2019, 0, 1) + (Date.now() % 365) * 86_400_000);
  return d.toISOString().slice(0, 10);
};

test("crear, capturar con autoguardado, filtrar, vista previa y eliminar el borrador", async ({
  page,
  browser,
}) => {
  const fecha = fechaPrueba();
  await entrar(page, PLAN);
  await page.goto("/estatus");
  await expect(page.getByRole("heading", { name: "Últimos reportes" })).toBeVisible();

  // 1. Crear el día (si quedó de una corrida anterior, se abre el existente).
  await page.getByLabel("Fecha").fill(fecha);
  await page.getByRole("button", { name: "Nuevo reporte del día" }).click();
  const existe = page.getByRole("dialog", { name: "Ese día ya tiene reporte" });
  await Promise.race([
    page.waitForURL(`**/estatus/${fecha}`),
    existe.waitFor().then(() => existe.getByRole("button", { name: "Abrir" }).click()),
  ]);
  await page.waitForURL(`**/estatus/${fecha}`);
  await expect(page.getByText("Borrador", { exact: true }).first()).toBeVisible();

  // 2. El primer equipo pasa a INOPERATIVO: la fila pide motivo y horas.
  const grupo = page.getByRole("group", { name: /^Estado de / }).first();
  const codigo = (await grupo.getAttribute("aria-label"))!.replace("Estado de ", "");
  await grupo.getByRole("button", { name: "Inoperativo" }).click();
  await expect(page.getByText("Falta el motivo · Faltan las horas inoperativas").first()).toBeVisible();

  // 3. Filtro «Con datos faltantes»: sale solo ese equipo.
  await page.getByLabel("Estado", { exact: true }).selectOption("FALTANTES");
  await expect(page.getByRole("group", { name: /^Estado de / })).toHaveCount(1);

  // 4. Motivo y horas con coma: se guardan al salir del campo. La fila sigue a la vista ya completa.
  await page.getByLabel(`Motivo de ${codigo}`).fill("Falla de motor E2E");
  await page.getByLabel(`Horas inoperativas de ${codigo}`).fill("2,5");
  await page.getByLabel(`Motivo de ${codigo}`).focus();
  await expect(page.getByText("Guardando…")).toHaveCount(0);
  await expect(page.getByText(/Falta el motivo|Faltan las horas/)).toHaveCount(0);

  // 5. Recargar: lo capturado quedó en la base.
  await page.reload();
  await expect(page.getByLabel(`Motivo de ${codigo}`)).toHaveValue("Falla de motor E2E");
  await expect(page.getByLabel(`Horas inoperativas de ${codigo}`)).toHaveValue("2.5");

  // 6. Vista previa: la tabla muestra el motivo.
  await page.getByRole("button", { name: "Vista previa" }).click();
  await expect(page.getByRole("cell", { name: "Falla de motor E2E" })).toBeVisible();
  await page.getByRole("button", { name: "Captura" }).click();

  // 7. A 375 px nada se sale de la pantalla.
  await page.setViewportSize({ width: 375, height: 800 });
  const ancho = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(ancho).toBeLessThanOrEqual(375);
  await page.setViewportSize({ width: 1280, height: 800 });

  // 8. El técnico captura el mismo día, pero no puede eliminarlo.
  const tec = await nuevaPagina(browser, TEC);
  await tec.goto(`/estatus/${fecha}`);
  await expect(tec.getByLabel(`Motivo de ${codigo}`)).toHaveValue("Falla de motor E2E");
  await expect(tec.getByRole("button", { name: "Eliminar borrador" })).toHaveCount(0);
  await tec.context().close();

  // 9. El planificador elimina el borrador y vuelve al inicio.
  await page.getByRole("button", { name: "Eliminar borrador" }).click();
  const dlg = page.getByRole("dialog", { name: "Eliminar borrador" });
  await dlg.getByRole("button", { name: "Eliminar" }).click();
  await page.waitForURL("**/estatus");
  await expect(page.getByRole("status").filter({ hasText: "Borrador eliminado." })).toBeVisible();
});

// Un día fijo: cada corrida lo deja cerrado (cerrado y reabierto no se eliminan), así no se acumulan.
const DIA_CIERRE = "2018-06-15";

test("cerrar el día, reabrir con motivo y volver a cerrar (auditoría)", async ({ page }) => {
  await entrar(page, PLAN);
  await page.goto("/estatus");
  await page.getByLabel("Fecha").fill(DIA_CIERRE);
  await page.getByRole("button", { name: "Nuevo reporte del día" }).click();
  const existe = page.getByRole("dialog", { name: "Ese día ya tiene reporte" });
  await Promise.race([
    page.waitForURL(`**/estatus/${DIA_CIERRE}`),
    existe.waitFor().then(() => existe.getByRole("button", { name: "Abrir" }).click()),
  ]);
  await page.waitForURL(`**/estatus/${DIA_CIERRE}`);

  const reabrir = async (motivo: string) => {
    await page.getByRole("button", { name: "Reabrir" }).click();
    const dlg = page.getByRole("dialog", { name: /^Reabrir el / });
    // Motivo corto: lo frena el navegador con el mismo Zod del servidor.
    await dlg.getByLabel("Motivo").fill("abc");
    await dlg.getByRole("button", { name: "Reabrir" }).click();
    await expect(dlg.getByText("Escribe el motivo (mínimo 5 caracteres).")).toBeVisible();
    await dlg.getByLabel("Motivo").fill(motivo);
    await dlg.getByRole("button", { name: "Reabrir" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Reporte reabierto." })).toBeVisible();
    await expect(page.getByText("Borrador", { exact: true }).first()).toBeVisible();
  };
  const cerrar = async () => {
    await page.getByRole("button", { name: "Cerrar día" }).click();
    const dlg = page.getByRole("dialog", { name: /^Cerrar el / });
    await dlg.getByRole("button", { name: "Cerrar día" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Día cerrado" })).toBeVisible();
    await expect(page.getByText("Cerrado", { exact: true }).first()).toBeVisible();
  };

  // Si quedó cerrado de una corrida anterior, se reabre primero.
  if (await page.getByRole("button", { name: "Reabrir" }).isVisible()) await reabrir("Prueba E2E: reapertura previa");
  await cerrar();
  await expect(page.getByText(/V°B°: cajetín en blanco/)).toBeVisible();

  await reabrir("Prueba E2E: corregir datos");
  await expect(page.getByRole("heading", { name: "Auditoría" })).toBeVisible();
  // Reabierto: ya no se puede eliminar.
  await expect(page.getByRole("button", { name: "Eliminar borrador" })).toHaveCount(0);

  await cerrar();
  await expect(page.getByText("Recierre").first()).toBeVisible();
});
