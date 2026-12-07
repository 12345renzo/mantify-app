import { readSheet } from "read-excel-file/node";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { claveDe } from "./claves";
import { crearXlsx } from "../../src/shared/exportar/xlsx";

// Registro de intervenciones en la empresa de prueba: el técnico registra una intervención con el F-40 →
// el PDF del día y el Excel del mes la traen → el planificador importa un Excel dos veces sin duplicar → pestañas.
// El cruce lo prueba tests/integration/intervenciones.sql.
const PLAN = process.env.E2E_PLAN ?? "e2e.plan@prueba.pe";
const TEC = process.env.E2E_TEC ?? "e2e.tec@prueba.pe";
const EQUIPO = process.env.E2E_EQUIPO_PARADAS ?? "E2E-02";
const TECNICO = "Tito Técnico E2E";

test.skip(!claveDe(TEC), "Faltan las claves E2E_CLAVE_*");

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
  const d = new Date(Date.now() - min * 60_000 - 5 * 3_600_000);
  return d.toISOString().slice(0, 16);
}

// El catálogo no tiene datos por defecto: crea el motivo si aún no existe.
// Elige la opción que contiene el texto (los nombres de catálogo llevan sufijos).
async function elegir(select: Locator, texto: string) {
  const valor = await select
    .locator("option", { hasText: texto })
    .first()
    .getAttribute("value");
  await select.selectOption(valor ?? "");
}

// Corridas anteriores dejan intervenciones del mismo equipo: si avisa de cruce, se confirma.
async function confirmarCruce(dlg: Locator, boton: string) {
  // Lo que llegue primero: el aviso de cruce o el modal cerrado (guardado; el aviso de éxito dura 5 s).
  const cruce = dlg.locator('input[name="confirmarCruce"]');
  const hubo = await Promise.race([
    cruce.waitFor({ state: "visible", timeout: 20_000 }).then(() => true),
    dlg.waitFor({ state: "hidden", timeout: 20_000 }).then(() => false),
  ]);
  if (!hubo) return;
  await dlg.locator('input[name="confirmarCruce"]').check();
  await dlg.getByRole("button", { name: boton }).click();
}

async function motivo(page: Page, codigo: string, nombre: string) {
  await ir(page, "/catalogos?c=motivos_parada");
  if (await page.locator("tbody tr", { hasText: nombre }).count()) return;
  await page.getByRole("button", { name: "Nuevo", exact: true }).click();
  const dlg = page.getByRole("dialog", { name: /Nuevo/ });
  await dlg.getByLabel("Código").selectOption(codigo);
  await dlg.getByLabel("Nombre").fill(nombre);
  if (codigo.startsWith("PM")) {
    await dlg.getByLabel("Duración estándar (h)").fill("4");
  }
  await dlg.getByRole("button", { name: "Crear" }).click();
  await expect(dlg).toBeHidden();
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

test("registrar con F-40 → PDF del día y Excel → importar sin duplicar → pestañas", async ({
  page,
  request,
}) => {
  const ts = Date.now();

  // 0. Planificador: motivos MCI y PM1 (si faltan).
  await entrar(page, PLAN);
  await motivo(page, "MCI", "Correctivo inmediato E2E");
  await motivo(page, "PM1", "Preventivo 1 E2E");

  // 1. Técnico registra una intervención MCI con el F-40 (ya no hay «Iniciar parada»).
  await entrar(page, TEC);
  await ir(page, "/intervenciones");
  await expect(
    page.getByRole("button", { name: "Iniciar parada" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Intervención" }).click();
  let dlg = page.getByRole("dialog", { name: /Registro de intervención/ });
  const ini = 300 + (ts % 600);
  const parada = hace(ini);
  const salida = hace(ini - 60);
  await elegir(dlg.getByLabel("Código"), EQUIPO);
  await dlg.getByLabel("3. Fecha y hora de parada").fill(parada);
  await dlg.getByLabel("4. Horómetro o km (parada)").fill("1");
  await dlg.getByLabel("5. Fecha y hora de salida").fill(salida);
  await dlg.getByLabel("6. Horómetro o km (salida)").fill("2");
  await elegir(dlg.getByLabel("8. Motivo de parada"), "MCI");
  await dlg.getByLabel("Motor E2E").check();
  await dlg.getByLabel("11. Lugar de intervención").fill("Campo E2E");
  // 12 y 13 son listas; «Otros» pide cuál.
  await dlg
    .getByLabel("12. Responsable de la parada")
    .selectOption("MANTENIMIENTO");
  await dlg.getByLabel("13. Responsable de la demora").selectOption("OTROS");
  await dlg.getByLabel("Otro responsable de la demora").fill("Logística E2E");
  await dlg.getByLabel("14. Proyecto / frente de trabajo").fill("Frente E2E");
  await dlg
    .getByLabel("Tarea 1", { exact: true })
    .fill("Cambio de manguera hidráulica");
  await elegir(
    dlg.getByLabel("V°B° · Supervisor que valida"),
    "Sara Supervisora E2E",
  );
  await dlg.getByRole("button", { name: "Guardar" }).click();
  await confirmarCruce(dlg, "Guardar");
  await abrirCreada(page);
  const titulo = page.getByRole("heading", { level: 1 });
  await expect(titulo).toContainText("Cerrada");
  const codigo1 = (await titulo
    .locator(".font-mono")
    .first()
    .textContent())!.trim();

  // 3. El PDF del día y el Excel del mes la traen.
  const dia = (await page
    .getByText(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/)
    .first()
    .textContent())!.slice(0, 10);
  const cookies = (await page.context().cookies())
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  const pdf = await request.get(`/api/intervenciones/diario?fecha=${dia}`, {
    headers: { cookie: cookies },
  });
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toBe("application/pdf");
  // El reporte diario (modelo reporteDIA.pdf) lista equipo | motivo | tipo | horario, sin el N° de reporte.
  const textoPdf = (await pdf.body()).toString("latin1");
  expect(textoPdf).toContain(EQUIPO);
  expect(textoPdf).toContain(`${parada.slice(11)}-${salida.slice(11)}`);
  const xl = await request.get(
    `/api/intervenciones/mensual?mes=${dia.slice(0, 7)}`,
    { headers: { cookie: cookies } },
  );
  expect(xl.status()).toBe(200);
  // Hojas: 1 Respuestas de formulario, 2 Resumen, 3 Intervenciones.
  const detalle = await readSheet(await xl.body(), 3);
  const codigos = detalle.slice(1).map((f) => f[0]);
  expect(codigos).toContain(codigo1);

  // 7. Planificador importa un Excel dos veces: la segunda no duplica y avisa de las repetidas.
  await entrar(page, PLAN);
  // Hora distinta en cada corrida: equipo + motivo + hora repetidos son un duplicado.
  const base = Date.UTC(2026, 0, 1) + (ts % (300 * 24 * 60)) * 60_000;
  const importada = (min: number) =>
    new Date(base + min * 60_000).toISOString().slice(0, 16).replace("T", " ");
  const archivo = Buffer.from(
    crearXlsx([
      {
        nombre: "Paradas",
        filas: [
          [
            "ID_IMPORTACION",
            "EQUIPO",
            "MOTIVO",
            "INICIO",
            "FIN",
            "HOROMETRO_INICIO",
            "HOROMETRO_FIN",
            "DESCRIPCION",
            "RESPONSABLE",
          ],
          [
            `E2E-${ts}-1`,
            EQUIPO,
            "MCI",
            importada(0),
            importada(120),
            1,
            2,
            "Fuga",
            TECNICO,
          ],
          [
            `E2E-${ts}-2`,
            EQUIPO,
            "MCI",
            "2026-01-11 08:00",
            "2026-01-11 07:00",
            1,
            2,
            "Mal",
            TECNICO,
          ],
        ],
      },
    ]),
  );
  await ir(page, "/intervenciones");
  for (const [creadas, repetidas] of [
    ["1", "0"],
    ["0", "1"],
  ]) {
    await page.getByRole("button", { name: "Importar Excel" }).click();
    dlg = page.getByRole("dialog", {
      name: "Importar intervenciones desde Excel",
    });
    await dlg.locator('input[type="file"]').setInputFiles({
      name: "intervenciones.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: archivo,
    });
    await dlg.getByRole("button", { name: "Importar" }).click();
    const cifra = (t: string) =>
      dlg
        .locator("div.text-center", { has: page.getByText(t, { exact: true }) })
        .locator("p")
        .first();
    await expect(cifra("creadas")).toHaveText(creadas);
    await expect(cifra("ya importadas")).toHaveText(repetidas);
    await expect(cifra("con error")).toHaveText("1");
    await dlg.getByRole("button", { name: "Listo" }).click();
    await expect(dlg).toBeHidden();
    // "Listo" recarga la lista: esperar a que termine antes de navegar.
    await page.waitForLoadState("networkidle");
  }

  // 8. El planificador tiene las tres pestañas; el ranking de fallas ya no está aquí (sigue en Reportes).
  await expect(
    page.getByRole("link", { name: "Ranking de fallas" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Observados" }).click();
  await page.waitForURL(/vista=observados/);
  await expect(page.getByText(/Corrígelos según la observación/)).toBeVisible();
});
