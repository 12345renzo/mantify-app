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
import { MENSAJES } from "./mensajes-f40";

const bajar = async (url: string) => {
  try {
    const r = await fetch(url);
    return r.ok ? await r.blob() : null;
  } catch {
    return null;
  }
};

// El logo de la empresa (encabezado del PDF), también al abrir el formulario. Se guarda ya en JPEG.
let logoListo: Promise<Uint8Array | null> | null = null;
export function precargarLogoPdf() {
  logoListo ??= bajar("/api/empresa/logo")
    .then((b) => (b ? jpegParaPdf(b) : null))
    .catch(() => null);
  return logoListo;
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

  const quedan = (c.intervencion?.fotos ?? []).filter(
    (f) => !e.quitarFotos.includes(f.id),
  );

  // Todo a la vez: el logo (ya precargado al abrir el formulario), las fotos guardadas y las nuevas.
  // Sin firmas: el documento aún no está guardado; el PDF avisa en su lugar.
  const [logo, guardadas, nuevasJpeg] = await Promise.all([
    precargarLogoPdf(),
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
  const mapa = new Map<string, Uint8Array>();
  for (const [ruta, b] of guardadas) if (b) mapa.set(ruta, b);
  nuevasJpeg.forEach((b, i) => b && mapa.set(`nueva-${i}`, b));

  const r = armarVistaPrevia(e, {
    opciones: c.opciones,
    intervencion: c.intervencion,
    equipoOt: c.equipoOt,
    firmaPropia: null,
    ahora: c.ahora,
    nuevas: nuevas.length,
  });
  if (!r.ok) return { error: MENSAJES[r.error] ?? MENSAJES.datos };
  return {
    pdf: pdfF40(r.value, { empresa: c.opciones.empresa, codigo: c.opciones.codigoRegistroIntervencion, logo, vistaPrevia: true }, mapa, {
      motivos: c.opciones.motivos,
      sistemas: c.opciones.sistemas,
    }),
  };
}
