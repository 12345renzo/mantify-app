// Redibuja la imagen en un lienzo de hasta `lado` px (sin metadatos) y la exporta en `tipo`.
// null si el navegador no puede leerla (p. ej. HEIC).
async function redibujar(
  imagen: Blob,
  lado: number,
  tipo: string,
  calidad: number,
): Promise<Blob | null> {
  try {
    const bmp = await createImageBitmap(imagen);
    const k = Math.min(1, lado / Math.max(bmp.width, bmp.height));
    const lienzo = document.createElement("canvas");
    lienzo.width = Math.round(bmp.width * k);
    lienzo.height = Math.round(bmp.height * k);
    const c = lienzo.getContext("2d");
    if (!c) return null;
    // Fondo blanco: el JPEG no tiene transparencia.
    c.fillStyle = "#fff";
    c.fillRect(0, 0, lienzo.width, lienzo.height);
    c.drawImage(bmp, 0, 0, lienzo.width, lienzo.height);
    bmp.close();
    return await new Promise<Blob | null>((r) =>
      lienzo.toBlob(r, tipo, calidad),
    );
  } catch {
    return null;
  }
}

// Las fotos del celular pesan 3–6 MB: se reducen en el navegador a WebP de 1600 px antes de enviarlas
// (≈30 % menos que JPEG). Si el navegador no sabe hacer WebP (devuelve PNG), se usa JPEG.
// Si no puede leerla (p. ej. HEIC), se envía tal cual y el servidor la rechaza con un mensaje.
export async function comprimirImagen(
  archivo: File,
  lado = 1600,
  calidad = 0.82,
): Promise<File> {
  const webp = await redibujar(archivo, lado, "image/webp", calidad);
  if (webp?.type === "image/webp") {
    return new File([webp], "foto.webp", { type: "image/webp" });
  }
  const jpeg = await redibujar(archivo, lado, "image/jpeg", calidad);
  return jpeg ? new File([jpeg], "foto.jpg", { type: "image/jpeg" }) : archivo;
}

// Para armar un PDF en el navegador (solo incrusta JPEG o PNG): cualquier imagen → JPEG.
export async function jpegParaPdf(
  imagen: Blob,
  lado = 1600,
): Promise<Uint8Array | null> {
  const jpeg = await redibujar(imagen, lado, "image/jpeg", 0.85);
  return jpeg ? new Uint8Array(await jpeg.arrayBuffer()) : null;
}
