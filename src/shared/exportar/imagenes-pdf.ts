import sharp from "sharp";

const esWebp = (b: Uint8Array) =>
  b.length > 12 &&
  String.fromCharCode(...b.subarray(0, 4)) === "RIFF" &&
  String.fromCharCode(...b.subarray(8, 12)) === "WEBP";

// El PDF solo incrusta JPEG y PNG: las fotos WebP se pasan a JPEG antes de armarlo.
// Una WebP dañada se deja igual y el PDF sale sin esa imagen (como cualquier imagen ilegible).
export async function webpAJpeg(archivos: Map<string, Uint8Array>) {
  await Promise.all(
    [...archivos].map(async ([ruta, b]) => {
      if (!esWebp(b)) return;
      try {
        archivos.set(ruta, new Uint8Array(await sharp(b).jpeg({ quality: 85 }).toBuffer()));
      } catch {
        // se queda como está
      }
    }),
  );
  return archivos;
}
