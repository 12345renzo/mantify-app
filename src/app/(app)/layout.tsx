import { Suspense, type ReactNode } from "react";
import { obtenerActor } from "@/modules/acceso/infrastructure/sesion";
import { verMiFicha, verMisPendientes } from "@/modules/identidad/application/consultas";
import { reposIdentidad } from "@/modules/identidad/infrastructure";
import {
  ETIQUETA_ROL,
  esRol,
  puede,
} from "@/modules/identidad/domain/permisos";
import { Avisos } from "@/shared/ui/avisos";
import { AppShell, MenuCargando, MenuConRuta } from "./app-shell";
import { AvisosPendientes } from "./cuenta/avisos-pendientes";
import { MenuPerfil } from "./menu-perfil";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell
      perfil={
        <Suspense
          fallback={
            <span className="size-8 animate-pulse rounded-full bg-surface-2" />
          }
        >
          <Perfil />
        </Suspense>
      }
      menu={
        <Suspense fallback={<MenuCargando />}>
          <MenuDelUsuario />
        </Suspense>
      }
      aviso={
        <Suspense>
          <AvisosServidor />
        </Suspense>
      }
    >
      {children}
      <Avisos />
    </AppShell>
  );
}

// El permiso lo revisa cada página; aquí solo se arma lo que se muestra.
async function Perfil() {
  const actor = await obtenerActor();
  if (!actor) return null;
  // Sin await: el menú sale ya y los datos de «Ver perfil» llegan por detrás (el layout no se
  // vuelve a pintar al navegar, así que se piden una vez por carga y no en cada clic).
  const ficha = reposIdentidad()
    .then((r) => verMiFicha(actor, r.lector))
    .then((r) => (r.ok ? r.value : null))
    .catch(() => null);
  return (
    <MenuPerfil
      email={actor.email}
      rol={esRol(actor.rol) ? ETIQUETA_ROL[actor.rol] : "Usuario"}
      firma={actor.habilitado && puede(actor.rol, "crear", "trabajos")}
      empresa={actor.habilitado && actor.rol === "PLANIFICADOR"}
      datos={ficha}
    />
  );
}

async function MenuDelUsuario() {
  const actor = await obtenerActor();
  return <MenuConRuta rol={actor?.habilitado ? actor.rol : null} />;
}

// Avisos, no bloqueo: siguen en todos los módulos hasta que se cambie la clave, se cargue la firma o
// (planificador) los códigos. Los hechos salen a la vez que el acceso; los códigos actuales, solo si faltan.
async function AvisosServidor() {
  const actor = obtenerActor();
  const lector = reposIdentidad().then((r) => r.lector);
  const { pendientes, diasDemo } = await verMisPendientes(actor, lector);
  const a = await actor;
  const ficha =
    a && pendientes.includes("codigos")
      ? lector
          .then((l) => verMiFicha(a, l))
          .then((r) => (r.ok ? r.value : null))
          .catch(() => null)
      : null;
  return <AvisosPendientes pendientes={pendientes} diasDemo={diasDemo} ficha={ficha} />;
}
