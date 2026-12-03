"use client";

import { useEffect, useState } from "react";
import { valoresDe } from "@/modules/identidad/application/esquemas";
import { Campo } from "@/shared/ui/campo";
import { campo } from "@/shared/ui/estilos";
import { erroresZod, type Errores } from "@/shared/ui/use-formulario";
import { comprimirImagen } from "@/shared/ui/comprimir-imagen";
import type { z } from "zod";

// Valida en el navegador con el mismo esquema y la misma lista de campos que la action; el logo es opcional.
export function validarEmpresa(
  esquema: z.ZodType,
  campos: string[],
  fd: FormData,
): Errores {
  const e = erroresZod(esquema, valoresDe(fd, campos));
  const logo = fd.get("logo");
  if (logo instanceof File && logo.size > 0 && !logo.type.startsWith("image/")) {
    e.logo = "El archivo no es una imagen.";
  }
  return e;
}

// Después de validar: un logo pesado (foto del celular) se achica en el navegador para no pasar de 1 MB.
// Uno liviano va tal cual: el servidor igual lo normaliza a WebP de 600 px con sharp.
const LIVIANO = 300 * 1024;
export async function prepararLogo(fd: FormData): Promise<FormData> {
  const logo = fd.get("logo");
  if (logo instanceof File && logo.size > LIVIANO) {
    fd.set("logo", await comprimirImagen(logo, 600, 0.9));
  }
  return fd;
}

// Datos de la empresa (Nueva y Editar). Razón social y correo de contacto son obligatorios.
export function CamposEmpresa({
  valores = {},
  errores,
  tieneLogo = false,
  empresaId,
}: {
  valores?: Record<string, string>;
  errores: Errores;
  tieneLogo?: boolean;
  // Solo en «Editar»: para mostrar el logo actual.
  empresaId?: string;
}) {
  const inv = (k: string) => (errores[k] ? true : undefined);
  return (
    <>
      <Campo id="nombre" label="Nombre comercial" ancho error={errores.nombre}>
        <input
          id="nombre"
          name="nombre"
          maxLength={120}
          defaultValue={valores.nombre}
          placeholder="Minera Andina"
          className={campo}
          aria-invalid={inv("nombre")}
        />
      </Campo>
      <Campo id="razonSocial" label="Razón social" error={errores.razonSocial}>
        <input
          id="razonSocial"
          name="razonSocial"
          maxLength={160}
          defaultValue={valores.razonSocial}
          placeholder="Minera Andina S.A.C."
          className={campo}
          aria-invalid={inv("razonSocial")}
        />
      </Campo>
      <Campo id="ruc" label="RUC" error={errores.ruc} ayuda="11 dígitos, sin guiones.">
        <input
          id="ruc"
          name="ruc"
          inputMode="numeric"
          maxLength={11}
          defaultValue={valores.ruc}
          placeholder="20123456789"
          className={`${campo} tabular-nums`}
          aria-invalid={inv("ruc")}
        />
      </Campo>
      <Campo
        id="correoContacto"
        label="Correo de contacto"
        error={errores.correoContacto}
        ayuda="Aquí llegan los avisos de vencimiento."
      >
        <input
          id="correoContacto"
          name="correoContacto"
          type="email"
          maxLength={160}
          defaultValue={valores.correoContacto}
          placeholder="administracion@empresa.pe"
          className={campo}
          aria-invalid={inv("correoContacto")}
        />
      </Campo>
      <Campo
        id="diasGracia"
        label="Días de gracia"
        error={errores.diasGracia}
        ayuda="Entre 0 y 30. Por defecto 1."
      >
        <input
          id="diasGracia"
          name="diasGracia"
          type="number"
          min={0}
          max={30}
          step={1}
          defaultValue={valores.diasGracia ?? "1"}
          className={`${campo} tabular-nums`}
          aria-invalid={inv("diasGracia")}
        />
      </Campo>
      <CampoLogo error={errores.logo} actual={tieneLogo && empresaId ? `/api/empresas/${empresaId}/logo` : null} editando={!!empresaId} />
    </>
  );
}

// Logo opcional (PNG, JPG o WebP): sale en el encabezado del PDF de intervenciones (F-40).
// En «Editar» muestra el logo actual (o «Sin logo»); al elegir otra imagen, muestra la nueva en su lugar.
function CampoLogo({
  error,
  actual,
  editando,
}: {
  error?: string;
  actual: string | null;
  editando: boolean;
}) {
  const [vista, setVista] = useState<string | null>(null);
  const [cargado, setCargado] = useState<"si" | "no" | "error">("no");
  useEffect(() => () => {
    if (vista) URL.revokeObjectURL(vista);
  }, [vista]);
  return (
    <Campo
      id="logo"
      label="Logo"
      opcional
      ancho
      error={error}
      ayuda={
        actual
          ? "Ya tiene logo. Elige otra imagen solo si quieres reemplazarlo."
          : "Sale en el encabezado del PDF de intervenciones. PNG o JPG."
      }
    >
      <div className="flex flex-wrap items-center gap-3">
        <input
          id="logo"
          name="logo"
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const a = e.target.files?.[0];
            setVista(a && a.type.startsWith("image/") ? URL.createObjectURL(a) : null);
          }}
          className={`${campo} min-w-0 basis-full sm:basis-0 sm:flex-1 file:mr-3 file:rounded-md file:border-0 file:bg-surface-2 file:px-3 file:py-1 file:text-sm file:font-medium`}
          aria-invalid={error ? true : undefined}
        />
        {vista ? (
          // eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:)
          <img
            src={vista}
            alt="Vista previa del logo"
            className="h-14 w-32 shrink-0 rounded-md border border-border bg-white object-contain p-1"
          />
        ) : actual ? (
          <span className="relative grid h-14 w-32 shrink-0 place-items-center overflow-hidden rounded-md border border-border bg-white p-1">
            {cargado !== "si" && (
              <span className="text-xs text-muted">{cargado === "error" ? "No se pudo cargar" : "Cargando…"}</span>
            )}
            {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada servida por la API */}
            <img
              src={actual}
              alt="Logo actual"
              onLoad={() => setCargado("si")}
              onError={() => setCargado("error")}
              className={`absolute inset-1 h-[calc(100%-0.5rem)] w-[calc(100%-0.5rem)] object-contain ${cargado === "si" ? "" : "opacity-0"}`}
            />
          </span>
        ) : (
          editando && (
            <span className="grid h-14 w-32 shrink-0 place-items-center rounded-md border border-dashed border-border text-xs text-muted">
              Sin logo
            </span>
          )
        )}
      </div>
    </Campo>
  );
}
