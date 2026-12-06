// acceso-rls: con sesión viva cada rol ve lo suyo; con el MISMO JWT tras cerrar sesión, nada (lectura y escritura).
// Uso: node --env-file=.env tests/integration/acceso-rls-sesion.mjs   (cuentas E2E_* del .env; no imprime claves)
import { createClient } from "@supabase/supabase-js";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const CUENTAS = [
  ["PLANIFICADOR", process.env.E2E_PLAN, process.env.E2E_CLAVE_PLAN],
  ["TECNICO", process.env.E2E_TEC, process.env.E2E_CLAVE_TEC],
  ["SUPERADMIN", process.env.E2E_SUPERADMIN, process.env.E2E_CLAVE_SUPERADMIN],
];
const TABLAS = [
  "empresas", "usuarios", "personas", "equipos", "lecturas_horometro", "intervenciones", "backlogs",
  "preventivos", "registros_engrase", "categorias_equipo", "motivos_parada", "membresias", "pagos",
];

const cliente = (token) =>
  createClient(URL, ANON, {
    auth: { persistSession: false },
    ...(token ? { global: { headers: { Authorization: `Bearer ${token}` } } } : {}),
  });

async function conteos(db) {
  const r = await Promise.all(
    TABLAS.map((t) => db.from(t).select("*", { count: "exact", head: true }).then((x) => x.count ?? 0)),
  );
  return Object.fromEntries(TABLAS.map((t, i) => [t, r[i]]));
}

let fallas = 0;
const revisar = (ok, msg) => {
  console.log(`${ok ? "ok  " : "FALLA"} ${msg}`);
  if (!ok) fallas++;
};

for (const [rol, correo, clave] of CUENTAS) {
  if (!correo || !clave) {
    console.log(`omitido ${rol}: faltan sus variables E2E_*`);
    continue;
  }
  const auth = cliente();
  const { data, error } = await auth.auth.signInWithPassword({ email: correo, password: clave });
  if (error) {
    revisar(false, `${rol}: no pudo iniciar sesión (${error.message})`);
    continue;
  }
  const token = data.session.access_token;
  const viva = cliente(token);
  const [acceso, antes] = await Promise.all([viva.rpc("mi_acceso").maybeSingle(), conteos(viva)]);
  revisar(acceso.data?.habilitado === true, `${rol}: acceso vigente con sesión viva`);
  revisar(Object.values(antes).some((n) => n > 0), `${rol}: con sesión viva ve datos (${JSON.stringify(antes)})`);

  await auth.auth.signOut(); // revoca la sesión en la base; el JWT sigue sin expirar
  const muerta = cliente(token);
  const [acceso2, despues, sa, escritura] = await Promise.all([
    muerta.rpc("mi_acceso").maybeSingle(),
    conteos(muerta),
    muerta.rpc("es_superadmin"),
    muerta.from("categorias_equipo").insert({ nombre: "rls-no-debe-entrar" }).select("id"),
  ]);
  revisar(acceso2.data?.habilitado === false && acceso2.data?.motivo === "SESION_REVOCADA", `${rol}: mi_acceso dice SESION_REVOCADA`);
  const visibles = Object.entries(despues).filter(([, n]) => n > 0);
  revisar(visibles.length === 0, `${rol}: mismo JWT tras cerrar sesión no ve nada${visibles.length ? ` (ve ${JSON.stringify(visibles)})` : ""}`);
  revisar(sa.data === false, `${rol}: es_superadmin() = false tras cerrar sesión`);
  revisar(!!escritura.error && !escritura.data?.length, `${rol}: no puede escribir tras cerrar sesión`);
}

console.log(fallas ? `\n${fallas} falla(s)` : "\ntodo bien");
process.exit(fallas ? 1 : 0);
