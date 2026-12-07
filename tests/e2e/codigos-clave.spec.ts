import { expect, test, type Page } from "@playwright/test";
import { claveDe } from "./claves";

// SPEC-cuenta-codigos-operaciones: códigos de operaciones del planificador (con su aviso) y
// «Cambiar contraseña» de otra cuenta. Deja la empresa de prueba con el código SGIF-FOR-MTTO-40
// (las demás pruebas de intervenciones lo necesitan) y una cuenta inactiva más, como cuentas.spec.
const PLAN = process.env.E2E_PLAN ?? "e2e.plan@prueba.pe";
const SELLO = Date.now().toString(36);
const CORREO = `e2e.clave.${SELLO}@prueba.pe`;
const APELLIDO = `Clave ${SELLO}`;

test.skip(!claveDe(PLAN), "Faltan las claves E2E_CLAVE_*");

async function entrar(page: Page, correo: string, clave: string) {
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Correo").fill(correo);
  await page.getByLabel("Contraseña", { exact: true }).fill(clave);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/inicio");
  await page.waitForLoadState("networkidle");
}

async function abrirCodigos(page: Page) {
  await page.locator('button[aria-haspopup="menu"]').click();
  await page.getByRole("menuitem", { name: "Códigos de operaciones" }).click();
  return page.getByRole("dialog", { name: "Códigos de operaciones" });
}

const AVISO_CODIGOS = "Ingresa los códigos de operaciones de tu empresa";

test("planificador carga los códigos: valida, guarda, quita el aviso y muestra lo actual", async ({
  page,
}) => {
  await entrar(page, PLAN, claveDe(PLAN));

  const dlg = await abrirCodigos(page);
  const campo = dlg.getByLabel("Registro de intervenciones (F-40)");
  await expect(campo).toBeVisible();

  // El valor reservado y los caracteres raros no se aceptan.
  await campo.fill("EMPRESA SIN CODIGO");
  await dlg.getByRole("button", { name: "Guardar códigos" }).click();
  await expect(dlg.getByText("Escribe el código real de tu empresa.")).toBeVisible();
  await campo.fill("CÓDIGO-1");
  await dlg.getByRole("button", { name: "Guardar códigos" }).click();
  await expect(dlg.getByText(/Solo letras sin tilde/)).toBeVisible();

  await campo.fill("  SGIF-FOR-MTTO-40 ");
  await dlg.getByRole("button", { name: "Guardar códigos" }).click();
  await expect(dlg).toBeHidden();
  await expect(page.getByText("Códigos guardados.")).toBeVisible();
  await expect(page.getByText(AVISO_CODIGOS)).toHaveCount(0);

  // Al volver a abrir sale el código guardado, sin espacios.
  await page.waitForLoadState("networkidle");
  const otra = await abrirCodigos(page);
  await expect(otra.getByLabel("Registro de intervenciones (F-40)")).toHaveValue(
    "SGIF-FOR-MTTO-40",
  );
  await otra.getByRole("button", { name: "Cancelar" }).click();
});

test("planificador cambia la contraseña de su equipo (no la suya): la nueva sirve y pide cambiarla", async ({
  page,
}) => {
  await entrar(page, PLAN, claveDe(PLAN));
  await page.goto("/personal");

  // En su propia fila no hay «Cambiar contraseña».
  await expect(
    page
      .locator("tbody tr", { hasText: PLAN })
      .getByRole("button", { name: "Cambiar contraseña" }),
  ).toHaveCount(0);

  // Cuenta de prueba nueva (no se toca la clave de las cuentas e2e fijas).
  await page.getByRole("button", { name: "Nueva cuenta" }).click();
  const nueva = page.getByRole("dialog", { name: "Nueva cuenta" });
  await nueva.getByLabel("Rol").selectOption({ label: "Técnico" });
  await nueva.getByLabel("Correo para ingresar").fill(CORREO);
  await nueva.getByLabel("Nombres").fill("Leo");
  await nueva.getByLabel("Apellidos").fill(APELLIDO);
  await nueva.getByLabel("Cargo", { exact: true }).selectOption("OTRO");
  await nueva.getByLabel("Otro cargo").fill("Operador E2E");
  await nueva.getByRole("button", { name: "Crear cuenta" }).click();
  const primera = await nueva.locator("code").nth(1).innerText();
  await nueva.getByRole("button", { name: "Listo, ya la copié" }).click();

  const fila = page.locator("tbody tr:visible", { hasText: CORREO });
  await page.goto(`/personal?cq=${encodeURIComponent(CORREO)}`);
  await fila.getByRole("button", { name: "Cambiar contraseña" }).click();
  const confirmar = page.getByRole("dialog", { name: "Cambiar contraseña" });
  await expect(confirmar).toContainText(CORREO);
  await confirmar.getByRole("button", { name: "Sí, generar contraseña" }).click();
  await expect(confirmar).toContainText("Contraseña nueva lista");
  const clave = await confirmar.locator("code").nth(1).innerText();
  expect(clave).not.toBe(primera);
  await confirmar.getByRole("button", { name: "Listo, ya la copié" }).click();

  // La clave anterior ya no sirve; la nueva sí, y la app pide cambiarla.
  await page.context().clearCookies();
  await page.goto("/login");
  await page.getByLabel("Correo").fill(CORREO);
  await page.getByLabel("Contraseña", { exact: true }).fill(primera);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page).toHaveURL(/\/login/);
  await entrar(page, CORREO, clave);
  await expect(page.getByText(/cambia la contraseña que te asignaron/)).toBeVisible();
  await expect(page.getByText(/Carga tu firma/)).toBeVisible();
  // Sin desbordarse en el celular.
  await page.setViewportSize({ width: 375, height: 800 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.setViewportSize({ width: 1280, height: 800 });

  // Limpieza: la deja inactiva para no gastar cupo.
  await entrar(page, PLAN, claveDe(PLAN));
  await page.goto(`/personal?cq=${encodeURIComponent(CORREO)}`);
  await fila.getByRole("button", { name: "Desactivar" }).click();
  await page
    .getByRole("dialog", { name: "Desactivar cuenta" })
    .getByRole("button", { name: "Sí, desactivar" })
    .click();
  await expect(fila).toContainText("Inactiva");
});
