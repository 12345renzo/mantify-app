// «Previsualizar PDF»: todo en el navegador, sin guardar ni enviar el formulario. Lee el formulario
// igual que Guardar (leerF40 + esquema), arma el reporte y genera el mismo PDF que el definitivo.
import { vistaPreviaSchema } from "@/modules/intervenciones/application/esquemas";
import { leerF40 } from "@/modules/intervenciones/application/leer-f40";
import { pdfF40 } from "@/modules/intervenciones/application/pdf-f40";
import type {
  IntervencionDetalle,
  OpcionesIntervencion,
} from "@/modules/intervenciones/application/repositorios";
import { armarVistaPrevia } from "@/modules/intervenciones/application/vista-previa";
import type { FechaHora } from "@/modules/intervenciones/domain/duracion";
import { jpegParaPdf } from "@/shared/ui/comprimir-imagen";
import { precargarFirma } from "../trabajos/modal-firma";
import { MENSAJES } from "./mensajes-f40";

const bajar = async (url: string) => {
  try {
    const r = await fetch(url);
    return r.ok ? await r.blob() : null;
  } catch {
    return null;
  }
};

// La imagen de la firma propia se baja al abrir el formulario (no al hacer clic). Se renueva a los
// 4 minutos, como su URL firmada.
let firmaLista: Promise<Blob | null> | null = null;
let firmaEn = 0;
export function precargarFirmaPdf() {
  if (!firmaLista || Date.now() - firmaEn > 240_000) {
    firmaEn = Date.now();
    firmaLista = precargarFirma()
      .then((url) => (url ? bajar(url) : null))
      .catch(() => null);
  }
  return firmaLista;
}

export async function pdfVistaPrevia(
  form: HTMLFormElement,
  c: {
    opciones: OpcionesIntervencion;
    intervencion?: IntervencionDetalle;
    equipoOt?: string;
    personaId: string | null;
    ahora: FechaHora;
  },
): Promise<{ pdf: Uint8Array } | { error: string }> {
  const fd = new FormData(form);
  // Solo las ranuras con archivo, cada una con su etapa y descripción (igual que al guardar).
  const archivos = fd.getAll("fotos");
  const etapas = fd.getAll("fotoEtapa");
  const descripciones = fd.getAll("fotoDescripcion");
  for (const k of ["fotos", "fotoEtapa", "fotoDescripcion"]) fd.delete(k);
  const nuevas: File[] = [];
  archivos.forEach((f, i) => {
    if (!(f instanceof File) || f.size === 0) return;
    nuevas.push(f);
    fd.append("fotoEtapa", String(etapas[i] ?? "DESPUES"));
    fd.append("fotoDescripcion", String(descripciones[i] ?? ""));
  });

  const { objeto } = leerF40(fd, [
    "equipoId",
    "inicio",
    "horometroInicio",
    "responsableId",
    "responsableExterno",
  ]);
  const datos = vistaPreviaSchema.safeParse(objeto);
  if (!datos.success)
    return { error: datos.error.issues[0]?.message ?? MENSAJES.datos };
  const e = datos.data;

  // La firma propia solo si el responsable es quien llena el formulario (la de otro sale al guardar).
  const responsableId = c.intervencion
    ? c.intervencion.responsableId
    : (e.responsableId ?? null);
  const propia = responsableId !== null && responsableId === c.personaId;
  const quedan = (c.intervencion?.fotos ?? []).filter(
    (f) => !e.quitarFotos.includes(f.id),
  );

  // Todo a la vez: la firma (ya precargada al abrir el menú), las fotos guardadas y las nuevas.
  const [firma, guardadas, nuevasJpeg] = await Promise.all([
    propia ? precargarFirmaPdf() : Promise.resolve(null),
    Promise.all(
      quedan.map(
        async (f) =>
          [
            f.ruta,
            f.url ? await bajar(f.url).then((b) => b && jpegParaPdf(b)) : null,
          ] as const,
      ),
    ),
    Promise.all(nuevas.map((f) => jpegParaPdf(f))),
  ]);
  if (propia && !firma) return { error: MENSAJES.sin_firma };

  const mapa = new Map<string, Uint8Array>();
  if (firma) mapa.set("mi-firma", new Uint8Array(await firma.arrayBuffer()));
  for (const [ruta, b] of guardadas) if (b) mapa.set(ruta, b);
  nuevasJpeg.forEach((b, i) => b && mapa.set(`nueva-${i}`, b));

  const r = armarVistaPrevia(e, {
    opciones: c.opciones,
    intervencion: c.intervencion,
    equipoOt: c.equipoOt,
    firmaPropia: firma ? "mi-firma" : null,
    ahora: c.ahora,
    nuevas: nuevas.length,
  });
  if (!r.ok) return { error: MENSAJES[r.error] ?? MENSAJES.datos };
  return { pdf: pdfF40(r.value, c.opciones.empresa, mapa) };
}
