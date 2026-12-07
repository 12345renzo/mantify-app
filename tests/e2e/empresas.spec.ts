import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { claveDe } from "./claves";

// Módulo Empresas (superadmin): razón social y correo obligatorios, aviso al salir y logo desde «Editar».
// No crea empresas: edita la de prueba (RUC 20999999995) y le deja un logo (sale en su PDF F-40).
const SA = process.env.E2E_SUPERADMIN ?? "";
const RUC = "20999999995";

test.skip(!SA || !claveDe(SA), "Faltan E2E_SUPERADMIN y E2E_CLAVE_SUPERADMIN");

async function entrar(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(SA);
  await page.getByLabel("Contraseña", { exact: true }).fill(claveDe(SA));
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/panel");
  await page.goto("/empresas");
}

test("Nueva empresa: razón social y correo son obligatorios; con algo escrito pide confirmar al salir", async ({
  page,
}) => {
  await entrar(page);
  await page.getByRole("button", { name: "Nueva empresa" }).click();
  const dlg = page.getByRole("dialog", { name: "Nueva empresa" });
  await dlg.getByLabel("Nombre comercial").fill("Empresa E2E sin crear");
  await dlg.getByLabel("RUC").fill("20111111111");
  await dlg.getByRole("button", { name: "Crear empresa" }).click();
  await expect(dlg.getByText("Escribe la razón social.")).toBeVisible();
  await expect(dlg.getByText("Escribe el correo de contacto.")).toBeVisible();
  await dlg.getByLabel("Correo de contacto").fill("no-es-correo");
  await expect(dlg.getByText("Correo no válido.")).toBeVisible();

  // Esc con algo escrito: pregunta; «Seguir llenando» conserva lo escrito.
  await page.keyboard.press("Escape");
  const aviso = page.getByRole("alertdialog", { name: "¿Salir sin guardar?" });
  await expect(aviso).toBeVisible();
  await aviso.getByRole("button", { name: "Seguir llenando" }).click();
  await expect(dlg.getByLabel("Nombre comercial")).toHaveValue("Empresa E2E sin crear");
  await dlg.getByRole("button", { name: "Cancelar" }).click();
  await expect(dlg).toBeHidden();
});

test("Editar: sube el logo y queda en el detalle de la empresa", async ({ page }) => {
  const logo = await sharp({
    create: { width: 240, height: 120, channels: 3, background: { r: 200, g: 30, b: 30 } },
  })
    .png()
    .toBuffer();
  await entrar(page);
  const fila = page.locator("tr", { hasText: RUC });
  await fila.getByRole("button", { name: "Editar" }).click();
  const dlg = page.getByRole("dialog", { name: "Editar empresa" });
  await dlg.getByLabel("Razón social").fill("Prueba E2E Corte 4 S.A.C.");
  await dlg.getByLabel("Correo de contacto").fill("e2e.empresa@prueba.pe");
  await dlg.getByLabel(/^Logo/).setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: logo });
  await expect(dlg.getByRole("img", { name: "Vista previa del logo" })).toBeVisible();
  const t0 = Date.now();
  await dlg.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(dlg).toBeHidden({ timeout: 15_000 });
  console.log("guardar ms", Date.now() - t0);

  // Al volver a abrir «Editar», sale el logo actual.
  await fila.getByRole("button", { name: "Editar" }).click();
  await expect(dlg.getByRole("img", { name: "Logo actual" })).toBeVisible();
  await expect
    .poll(() => dlg.getByRole("img", { name: "Logo actual" }).evaluate((i: HTMLImageElement) => i.naturalWidth))
    .toBeGreaterThan(0);
  await dlg.getByRole("button", { name: "Cancelar" }).click();

  await fila.getByRole("link").first().click();
  await expect(page.getByRole("img", { name: "Logo de la empresa" })).toBeVisible();
  await expect(page.getByText("Prueba E2E Corte 4 S.A.C.")).toBeVisible();
});

test("tabla: buscar por RUC, filtrar y ordenar los resuelve la base sin repintar la página", async ({ page }) => {
  await entrar(page);
  const rsc: string[] = [];
  // Solo cuenta volver a pintar /empresas (los enlaces de las filas y del menú se precargan, eso no).
  page.on("request", (r) => {
    if (r.headers()["rsc"] && new URL(r.url()).pathname === "/empresas") rsc.push(r.url());
  });
  const listo = () => expect(page.locator('[data-resultados][aria-busy="true"]')).toHaveCount(0);
  const filas = page.locator("tbody tr:visible");

  await page.getByRole("searchbox", { name: "Buscar por nombre o RUC" }).fill(RUC);
  await expect(page).toHaveURL(new RegExp(`q=${RUC}`));
  await listo();
  await expect(filas).toHaveCount(1);
  await expect(filas.first()).toContainText(RUC);

  await page.getByRole("searchbox", { name: "Buscar por nombre o RUC" }).fill("");
  await page.getByLabel("Estado", { exact: true }).selectOption("INACTIVA");
  await expect(page).toHaveURL(/estado=INACTIVA/);
  await listo();
  for (const f of await filas.all()) await expect(f).toContainText("Inactiva");

  await page.getByLabel("Estado", { exact: true }).selectOption("");
  await page.getByRole("button", { name: /^Vence/ }).click();
  await expect(page).toHaveURL(/orden=vence/);
  await listo();
  expect(rsc).toEqual([]);

  // El enlace se comparte: otra pestaña abre la misma consulta.
  const otra = await page.context().newPage();
  await otra.goto(page.url());
  await expect(otra.locator("th", { hasText: "Vence" })).toHaveAttribute("aria-sort", "ascending");
  await otra.close();
});
