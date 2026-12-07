"use client";

import { useState } from "react";
import { boton } from "@/shared/ui/estilos";

// En el celular comparte el PDF como archivo; en la computadora lo descarga y abre WhatsApp con un resumen.
export function BotonWhatsapp({ id, codigo, resumen }: { id: string; codigo: string; resumen: string }) {
  const [aviso, setAviso] = useState<string | null>(null);
  async function enviar() {
    setAviso(null);
    const r = await fetch(`/api/intervenciones/${id}/pdf`);
    if (!r.ok) return setAviso("No se pudo generar el PDF.");
    // El nombre lo pone el servidor (lleva el código del formato de la empresa).
    const nombre = r.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? `${codigo}.pdf`;
    const archivo = new File([await r.blob()], nombre, { type: "application/pdf" });
    if (navigator.canShare?.({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], text: resumen });
      } catch {
        // El usuario cerró el diálogo de compartir: no es un error.
      }
      return;
    }
    const url = URL.createObjectURL(archivo);
    const a = Object.assign(document.createElement("a"), { href: url, download: archivo.name });
    a.click();
    URL.revokeObjectURL(url);
    window.open(
      `https://wa.me/?text=${encodeURIComponent(`${resumen}\n(Arrastra o adjunta el PDF descargado en el chat.)`)}`,
      "_blank",
      "noopener",
    );
    setAviso("PDF descargado: adjúntalo en el chat de WhatsApp.");
  }
  return (
    <span className="flex items-center gap-2">
      <button type="button" onClick={enviar} className={boton.secundario}>
        WhatsApp
      </button>
      {aviso && <span className="text-xs text-muted" aria-live="polite">{aviso}</span>}
    </span>
  );
}
