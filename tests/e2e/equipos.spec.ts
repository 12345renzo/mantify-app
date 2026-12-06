// Equipos con React Query (cache-cliente): crear, registrar lectura y editar actualizan la lista y la ficha
// volviendo a pedir solo /api/equipos…, sin re-pintar la página (ni refresh() ni navegación RSC).
import { expect, test, type Page, type Request } from "@playwright/test";
import { claveDe } from "./claves";

const PLAN = process.env.E2E_PLAN ?? "e2e.plan@prueba.pe";
test.skip(!claveDe(PLAN), "Faltan las claves E2E_CLAVE_*");

async function entrar(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(PLAN);
  await page.getByLabel("Contraseña", { exact: true }).fill(claveDe(PLAN));
  await page.getByRole("button", { name: "Ingresar" }).click();
  await page.waitForURL("**/inicio", { timeout: 60_000 });
  await page.waitForLoadState("networkidle");
}

// Peticiones RSC (re-pintar la página desde el servidor) y GET de la caché, desde que se llama.
function vigilar(page: Page) {
  const rsc: string[] = [];
  const api: string[] = [];
  const ver = (r: Request) => {
    if (r.headers()["rsc"] === "1") rsc.push(r.url());
    if (new URL(r.url()).pathname.startsWith("/api/equipos")) api.push(r.url());
  };
  page.on("request", ver);
  return {
    rsc,
    api,
    parar: () => page.off("request", ver),
  };
}

test("crear, lectura y edición se ven sin re-pintar la página; al salir el GET ya no responde", async ({
  page,
}) => {
  const codigo = `E2E-Q${Date.now() % 1_000_000}`;
  await entrar(page);
  await page.goto("/equipos");
  await page.waitForLoadState("networkidle");

  // 1. Crear: el modal se cierra, sale el aviso y la lista trae el equipo (GET /api/equipos, sin RSC).
  let v = vigilar(page);
  await page.getByRole("button", { name: "Nuevo equipo" }).click();
  let dlg = page.getByRole("dialog", { name: "Nuevo equipo" });
  await dlg.getByLabel("Código", { exact: true }).fill(codigo);
  await dlg.getByLabel("Categoría").selectOption({ index: 1 });
  await dlg.getByLabel("Horómetro inicial").fill("10");
  await dlg.getByRole("button", { name: "Crear equipo" }).click();
  await expect(dlg).toBeHidden();
  await expect(page.getByRole("status").filter({ hasText: `Equipo ${codigo} creado` })).toBeVisible();
  await page.getByLabel("Buscar equipo").fill(codigo);
  const fila = page.locator("tbody tr", { hasText: codigo });
  await expect(fila).toBeVisible();
  await expect(fila).toContainText("10");
  v.parar();
  expect(v.api.some((u) => new URL(u).pathname === "/api/equipos")).toBe(true);
  expect(v.rsc).toEqual([]);

  // 2. Ficha → registrar lectura: el horómetro y el contador de lecturas cambian solos.
  await fila.getByRole("link", { name: codigo }).click();
  await page.waitForURL("**/equipos/*");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(codigo);
  await page.getByRole("button", { name: "Horómetro (1)" }).click();
  v = vigilar(page);
  await page.getByRole("button", { name: "Registrar lectura" }).click();
  dlg = page.getByRole("dialog", { name: "Registrar lectura" });
  await dlg.getByLabel("Lectura (h)").fill("125");
  await dlg.getByRole("button", { name: "Registrar lectura" }).click();
  await expect(dlg).toBeHidden();
  await expect(page.getByRole("button", { name: "Horómetro (2)" })).toBeVisible();
  await expect(page.locator("main")).toContainText("125");
  v.parar();
  expect(v.api.some((u) => new URL(u).pathname.startsWith("/api/equipos/"))).toBe(true);
  expect(v.rsc).toEqual([]);

  // 3. Editar: el modelo nuevo sale en el encabezado sin recargar (y la versión nueva llega a la caché).
  v = vigilar(page);
  await page.getByRole("button", { name: "Editar datos" }).click();
  dlg = page.getByRole("dialog", { name: `Editar ${codigo}` });
  await dlg.locator("#modelo").fill("Modelo E2E");
  await dlg.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(dlg).toBeHidden();
  await expect(page.locator("main")).toContainText("Modelo E2E");
  v.parar();
  expect(v.rsc).toEqual([]);
  // Editar otra vez con la versión que trajo la caché: no debe dar conflicto.
  await page.getByRole("button", { name: "Editar datos" }).click();
  dlg = page.getByRole("dialog", { name: `Editar ${codigo}` });
  await dlg.locator("#marca").fill("Marca E2E");
  await dlg.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(dlg).toBeHidden();
  await expect(page.locator("main")).toContainText("Marca E2E");

  // 4. Volver a la lista: ya trae la lectura nueva (la caché se invalidó).
  await page.getByRole("link", { name: "Equipos", exact: true }).first().click();
  await page.waitForURL("**/equipos");
  await page.getByLabel("Buscar equipo").fill(codigo);
  await expect(page.locator("tbody tr", { hasText: codigo })).toContainText("125");

  // 5. Cerrar sesión: el GET de la caché ya no entrega datos.
  await page.locator('[aria-haspopup="menu"]').first().click();
  await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
  await page.waitForURL("**/login");
  const r = await page.request.get("/api/equipos");
  expect(r.status()).toBe(401);
  expect(await r.text()).toBe("");
});
