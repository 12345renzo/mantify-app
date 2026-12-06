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

test("tabla: paginar, ordenar, filtrar y buscar los resuelve la base; la URL se comparte", async ({
  page,
}) => {
  await entrar(page);
  await page.goto("/equipos?vista=todos");
  await page.waitForLoadState("networkidle");
  const filas = page.locator("tbody tr");
  // Tras cada cambio la URL cambia al instante; las filas, cuando llega la página (antes: atenuadas).
  const listo = () =>
    expect(page.locator("[data-resultados]")).toHaveAttribute("aria-busy", "false");
  await expect(filas).toHaveCount(10);
  await expect(page.getByText(/^1–10 de \d+$/)).toBeVisible();

  const v = vigilar(page);
  // Página 2: solo un GET de esa página.
  await page.getByRole("button", { name: "Siguiente" }).click();
  await expect(page.getByText(/^11–\d+ de \d+$/)).toBeVisible();
  await expect(page).toHaveURL(/pagina=2/);
  await listo();

  // Ordenar por horómetro (de mayor a menor primero) vuelve a la página 1.
  await page.getByRole("button", { name: "Horómetro" }).click();
  await expect(page.locator('th[aria-sort="descending"]')).toContainText("Horómetro");
  await expect(page).toHaveURL(/orden=horometro&dir=desc|dir=desc.*orden=horometro/);
  await expect(page).not.toHaveURL(/pagina=/);
  await listo();
  await expect(page.getByText(/^1–10 de \d+$/)).toBeVisible();
  const horas = (await filas.locator("td:nth-child(5)").allTextContents()).map((t) =>
    Number(t.replace(/[^\d.]/g, "")),
  );
  expect(horas).toEqual([...horas].sort((a, b) => b - a));

  // Filtro propio: estado operativo.
  await page.getByLabel("Estado operativo").selectOption("OPERATIVO");
  await expect(page).toHaveURL(/estado=OPERATIVO/);
  await listo();
  for (const t of await filas.locator("td:nth-child(6)").allTextContents()) {
    expect(t).toBe("Operativo");
  }

  // Búsqueda (espera a que se deje de escribir).
  await page.getByLabel("Buscar equipo").fill("E2E-Q");
  await expect(page).toHaveURL(/q=E2E-Q/);
  await listo();
  for (const t of await filas.locator("td:first-child").allTextContents()) {
    expect(t).toContain("E2E-Q");
  }
  v.parar();
  expect(v.rsc).toEqual([]);
  expect(v.api.filter((u) => new URL(u).pathname === "/api/equipos").length).toBeGreaterThan(0);

  // La URL se comparte: otra pestaña ve lo mismo (la arma el servidor).
  const url = page.url();
  const primeras = await filas.locator("td:first-child").allTextContents();
  const otra = await page.context().newPage();
  await otra.goto(url);
  await expect(otra.locator("tbody tr")).toHaveCount(primeras.length);
  expect(await otra.locator("tbody tr td:first-child").allTextContents()).toEqual(primeras);
  await expect(otra.getByLabel("Estado operativo")).toHaveValue("OPERATIVO");
  await expect(otra.getByLabel("Buscar equipo")).toHaveValue("E2E-Q");
  await otra.close();
});
