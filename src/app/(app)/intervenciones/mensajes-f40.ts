import { MAX_FOTOS_INTERVENCION } from "@/modules/intervenciones/domain/revision-intervencion";

// Mismo texto clave en la app y en la base.
export const MENSAJES: Record<string, string> = {
  salida_antes: "La salida debe ser posterior a la hora de parada.",
  horometro_baja:
    "El horómetro de salida debe ser al menos 1 más que el de parada.",
  horometro_diferencia_minima:
    "El horómetro de salida debe ser al menos 1 más que el de parada.",
  horometro_diferencia_maxima:
    "En equipos por horas, la salida no puede pasar de 24 h sobre el horómetro de parada.",
  duplicado: "Ya hay una parada de este equipo con el mismo motivo y hora.",
  cruce:
    "Se cruza con otra parada del mismo equipo. Revisa las horas o marca «Confirmo el cruce».",
  fecha_futura:
    "La hora de salida (o de parada) es posterior a la hora actual. El reporte se registra cuando el trabajo ya terminó: corrige la hora o espera a terminar.",
  fotos_maximo: `Máximo ${MAX_FOTOS_INTERVENCION} fotos por parada.`,
  foto_no_valida: "Solo fotos JPG, PNG o WEBP de hasta 2 MB.",
  subida_fallida: "No se pudo subir la foto. Inténtalo de nuevo.",
  equipo_no_valido: "El equipo ya no está disponible. Recarga la página.",
  motivo_no_valido: "El motivo ya no está activo. Elige otro.",
  responsable_no_valido: "Esa persona ya no está activa. Elige otra.",
  area_no_valida: "Elige el responsable de la parada y el de la demora de la lista.",
  area_parada_otro:
    "Escribe cuál es el otro responsable de la parada (3 a 80 caracteres).",
  area_demora_otro:
    "Escribe cuál es el otro responsable de la demora (3 a 80 caracteres).",
  horas_reales:
    "El tiempo real debe ser mayor que cero y no puede superar el tiempo entre parada y salida.",
  tipo_no_valido: "Marca el tipo de parada.",
  motivo_otro: "Escribe cuál es el otro motivo de parada.",
  lugar_no_valido: "Elige el lugar de intervención.",
  frente_no_valido: "Elige el proyecto o frente de trabajo.",
  supervisor_sin_firma:
    "El supervisor elegido no tiene su firma cargada (menú de su nombre → Mi firma). Pídele que la suba o elige otro.",
  datos: "Faltan datos del reporte.",
  supervisor_no_valido:
    "Elige un supervisor activo que no sea el responsable ni quien registra.",
  sin_sistema: "Marca al menos un sistema intervenido.",
  tareas: "Describe entre 1 y 12 trabajos realizados.",
  materiales: "El formato admite hasta 10 materiales: agrupa algunos.",
  sin_firma:
    "Falta la firma en el perfil (menú de tu nombre → Mi firma). Sin firma no se puede guardar el reporte.",
  vb_no_pendiente: "Este reporte ya no está pendiente de tu V°B°.",
  vb_propio: "No puedes dar V°B° a un reporte tuyo.",
  nota_obligatoria: "Escribe qué debe corregir (mínimo 5 caracteres).",
  analisis_obligatorio:
    "En correctivos (MCI / MCP) el análisis de falla es obligatorio: escribe el síntoma y marca la causa raíz.",
  grasa_no_valida: "Elige un tipo de grasa activo.",
  sin_puntos:
    "El equipo no tiene puntos de engrase configurados (Engrase → plan del equipo).",
  fecha_anterior:
    "Ya hay un engrase posterior a esta fecha en el control diario.",
  horometro_menor: "El horómetro es menor que el del último engrase.",
  sin_ot: "El backlog no tiene una OT abierta.",
  no_responsable:
    "Solo el técnico responsable de la OT, un supervisor o el planificador pueden cerrarla.",
  fecha_antes_observacion:
    "La salida no puede ser antes de la fecha en que se observó el backlog.",
  "no autorizado":
    "Solo el responsable, quien la registró o el planificador pueden hacer esto.",
};
