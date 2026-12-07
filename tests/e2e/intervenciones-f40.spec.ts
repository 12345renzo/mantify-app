import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { claveDe } from "./claves";

// Formato F-40 y V°B° en la empresa de prueba: el técnico registra el reporte completo (con vista previa del PDF) →
// la supervisora lo observa desde «Por validar» → el técnico lo corrige desde «Observados» → la supervisora da el V°B°.
const TEC = process.env.E2E_TEC ?? "e2e.tec@prueba.pe";
const SUP = process.env.E2E_SUP ?? "e2e.sup@prueba.pe";
const EQUIPO = process.env.E2E_EQUIPO_F40 ?? "E2E01";

test.skip(!claveDe(TEC) || !claveDe(SUP), "Faltan las claves E2E_CLAVE_*");

// PNG de 1×1 para la foto.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==",
  "base64",
);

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
  return new Date(Date.now() - min * 60_000 - 5 * 3_600_000)
    .toISOString()
    .slice(0, 16);
}

// Elige la opción que contiene el texto (los nombres de catálogo llevan sufijos).
async function elegir(select: Locator, texto: string) {
  const valor = await select
    .locator("option", { hasText: texto })
    .first()
    .getAttribute("value");
  await select.selectOption(valor ?? "");
}

// Guarda; si la base avisa de un cruce con corridas anteriores, lo confirma y guarda de nuevo.
async function guardar(dlg: Locator) {
  await dlg.getByRole("button", { name: "Guardar" }).click();
  // Lo que llegue primero: el aviso de cruce o el modal cerrado (guardado; el aviso de éxito dura 5 s).
  const cruce = dlg.locator('input[name="confirmarCruce"]');
  const hubo = await Promise.race([
    cruce.waitFor({ state: "visible", timeout: 20_000 }).then(() => true),
    dlg.waitFor({ state: "hidden", timeout: 20_000 }).then(() => false),
  ]);
  if (!hubo) return;
  await dlg.locator('input[name="confirmarCruce"]').check();
  await dlg.getByRole("button", { name: "Guardar" }).click();
}

// Registrar ya no abre el detalle: cierra el modal y avisa con el código; el detalle se abre desde la lista.
async function abrirCreada(page: Page) {
  const aviso = page.getByText(
    /^Intervención [A-Z]+-\d+ registrada correctamente\.$/,
  );
  await expect(aviso).toBeVisible({ timeout: 15_000 });
  const codigo = (await aviso.textContent())!.match(/[A-Z]+-\d+/)![0];
  await page.goto(`/intervenciones?modo=todas&q=${codigo}`);
  await page.waitForLoadState("networkidle");
  await page.getByRole("link", { name: codigo, exact: true }).first().click();
  await page.waitForURL(/\/intervenciones\/[0-9a-f-]{36}$/);
  return codigo;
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
  // Salida igual a la parada: error debajo del campo al dejarlo.
  await dlg.getByLabel("6. Horómetro o km (salida)").fill("1");
  await dlg.getByLabel("6. Horómetro o km (salida)").blur();
  await expect(
    dlg.getByText("Debe ser al menos 1 más que el horómetro de parada (1)."),
  ).toBeVisible();
  // Más de 24 sobre la parada en un equipo por horas: también error.
  await dlg.getByLabel("6. Horómetro o km (salida)").fill("30");
  await expect(
    dlg.getByText(
      "En equipos por horas la salida no puede pasar de 25 (parada + 24).",
    ),
  ).toBeVisible();
  await dlg.getByLabel("6. Horómetro o km (salida)").fill("2");
  await expect(
    dlg.getByText("Debe ser al menos 1 más que el horómetro de parada (1)."),
  ).toHaveCount(0);
  await expect(dlg.getByText(/no puede pasar de 25/)).toHaveCount(0);
  await elegir(dlg.getByLabel("8. Motivo de parada"), "MCI");
  await dlg.getByLabel("Motor E2E").check();
  // 11-14 son texto libre.
  await dlg.getByLabel("11. Lugar de intervención").fill("Campo E2E");
  // 12 y 13 son listas; «Otros» pide cuál.
  await dlg
    .getByLabel("12. Responsable de la parada")
    .selectOption("MANTENIMIENTO");
  await dlg.getByLabel("13. Responsable de la demora").selectOption("OTROS");
  await dlg.getByLabel("Otro responsable de la demora").fill("Logística E2E");
  // Clic fuera del modal: pregunta (con el estilo del sistema) antes de cerrar; «Seguir llenando» vuelve
  // al formulario con lo llenado.
  await page.mouse.click(4, 4);
  const pregunta = page.getByRole("alertdialog", {
    name: "¿Salir sin guardar?",
  });
  await expect(pregunta).toBeVisible();
  await pregunta.getByRole("button", { name: "Seguir llenando" }).click();
  await expect(pregunta).toBeHidden();
  await expect(dlg).toBeVisible();
  await expect(dlg.getByLabel("11. Lugar de intervención")).toHaveValue(
    "Campo E2E",
  );
  const previa = dlg.getByRole("button", { name: "Previsualizar PDF" });
  await expect(previa).toBeDisabled();
  await dlg.getByLabel("14. Proyecto / frente de trabajo").fill("Frente E2E");
  await dlg
    .getByLabel("Tarea 1", { exact: true })
    .fill("Cambio de manguera E2E");
  // La tarea ya no lleva técnico ni HH.
  await expect(dlg.getByLabel("HH de la tarea 1")).toHaveCount(0);
  await elegir(
    dlg.getByLabel("V°B° · Supervisor que valida"),
    "Sara Supervisora E2E",
  );
  await expect(
    dlg.getByLabel("10. Tiempo real de la intervención (h)"),
  ).toHaveValue("1");
  // Sin marcar «Tiene evidencia fotográfica» no se piden fotos. La foto se ve antes de guardar.
  await expect(dlg.getByLabel("Foto 1", { exact: true })).toHaveCount(0);
  await dlg.getByLabel("Tiene evidencia fotográfica").check();
  await dlg
    .getByLabel("Foto 1", { exact: true })
    .setInputFiles({ name: "f.png", mimeType: "image/png", buffer: PNG });
  await expect(
    dlg.getByRole("img", { name: "Vista previa de la foto 1" }),
  ).toBeVisible();
  // Con todo lleno se habilita la vista previa: se arma en el navegador y se abre en otra pestaña,
  // sin enviar el formulario (el modal sigue abierto con lo llenado).
  await expect(previa).toBeEnabled();
  // Ningún POST lleva el formulario (la única lectura posible es la de la firma propia).
  const acciones: string[] = [];
  page.on("request", (r) => {
    if (
      r.method() === "POST" &&
      (r.postData() ?? "").includes("Cambio de manguera E2E")
    )
      acciones.push(r.url());
  });
  // El Firefox de Playwright no trae visor de PDF: en la pestaña nueva el PDF llega como descarga.
  const [pestana] = await Promise.all([
    page.waitForEvent("popup"),
    previa.click(),
  ]);
  const descarga = await pestana.waitForEvent("download", { timeout: 15_000 });
  expect(
    readFileSync(await descarga.path())
      .subarray(0, 5)
      .toString("latin1"),
  ).toBe("%PDF-");
  expect(acciones).toEqual([]);
  await pestana.close();
  await expect(dlg).toBeVisible();
  await guardar(dlg);
  await abrirCreada(page);
  const url = page.url();
  await expect(page.getByText("V°B° pendiente").first()).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Cambio de manguera E2E" }),
  ).toBeVisible();
  // El técnico no valida su propio reporte.
  await expect(page.getByRole("button", { name: "Dar V°B°" })).toHaveCount(0);

  const codigo = (await page
    .getByRole("heading", { level: 1 })
    .locator(".font-mono")
    .first()
    .textContent())!.trim();
  await expect(page.getByText("Campo E2E / Frente E2E")).toBeVisible();

  // 2. La supervisora solo tiene Registro y Por validar; lo observa desde la fila (la nota es obligatoria).
  await entrar(page, SUP);
  await ir(page, "/intervenciones?vista=validar");
  await expect(page.getByRole("button", { name: "Observados" })).toHaveCount(0);
  const fila = page.locator("tbody tr", { hasText: codigo });
  await fila.getByRole("button", { name: "Observar" }).click();
  let vb = page.getByRole("dialog", { name: "Observar el reporte" });
  await vb.getByRole("button", { name: "Enviar observación" }).click();
  await expect(vb.getByText(/mínimo 5 caracteres/)).toBeVisible();
  await vb.getByLabel("Observación").fill("Falta la foto del sello");
  await vb.getByRole("button", { name: "Enviar observación" }).click();
  await expect(vb).toBeHidden();
  await expect(page.locator("tbody tr", { hasText: codigo })).toHaveCount(0);

  // 3. El técnico lo ve en Observados (no en pendiente), lo corrige y vuelve a V°B° pendiente.
  await entrar(page, TEC);
  await ir(page, "/intervenciones?vista=observados");
  const obs = page.locator("tbody tr", { hasText: codigo });
  await expect(obs).toContainText("Falta la foto del sello");
  await obs.getByRole("link", { name: "Corregir" }).click();
  await page.waitForURL(url);
  await page.getByRole("button", { name: "Editar" }).click();
  const ed = page.getByRole("dialog", { name: "Registro de intervención" });
  // Ya tiene foto: la casilla sale marcada.
  await expect(ed.getByLabel("Tiene evidencia fotográfica")).toBeChecked();
  await ed.getByLabel("16. Observaciones generales").fill("Sello cambiado");
  // Con observaciones aparece «Generar backlog» (maqueta).
  await expect(ed.getByLabel(/Generar backlog/)).toBeVisible();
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
