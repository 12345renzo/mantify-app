# Spec Delta: Restablecer clave, códigos de operaciones y avisos de primer ingreso

Status: approved (2026-12-07)

Base: `SPEC.md` y `REQUISITOS.md` (esta delta solo cambia lo de abajo; el resto se hereda).

## Objetivo

1. Que un Planificador (y el Superadmin, solo sobre Planificadores) pueda **restablecer la clave** de otra cuenta.
2. Que cada empresa guarde **sus códigos de formato** (hoy `SGIF-FOR-MTTO-40` está fijo en el código) y que el
   Planificador los edite desde su perfil. Sin código no se crea el registro correspondiente.
3. Que el usuario nuevo vea **avisos en todos los módulos** hasta cambiar su clave, cargar su firma y (Planificador) cargar los códigos.

## Estado actual (verificado)

- `FORMATO_F40 = "SGIF-FOR-MTTO-40"` fijo en `intervenciones/application/pdf-f40.ts` (también aparece en `whatsapp.tsx` y la ruta del PDF).
- `empresas` no tiene columnas de códigos (sí `prefijo_requisicion`, `logo_ruta`, etc.).
- Ya existe `cambiarClave` (propia, marca `clave_cambiada`; «no obligatorio, pero se avisa») y `auth.admin.updateUserById` en `auth-supabase.ts` (usado por `cambiarCorreoYClave`, que genera clave con `generarClave()`).
- Ya existe firma (`cuenta/modal-ficha.tsx`, `api/cuenta/firma`) y pantallas `personal/`, `empresas/[id]/cuentas-empresa.tsx`.

## Comportamiento nuevo

### A. Restablecer clave de otra cuenta
- **Planificador**, en Personal/Cuentas de su empresa: acción «Restablecer clave» sobre cualquier cuenta de su empresa **excepto la suya** (para la suya existe «Cambiar clave»).
- **Superadmin**, en detalle de empresa → cuentas: la acción aparece **solo en filas con rol PLANIFICADOR**.
- Flujo: botón «Cambiar contraseña» → diálogo de confirmación con el diseño del sistema (nunca `window.confirm`) → «Sí» → se genera una clave nueva (`generarClave()`), se aplica con `auth.admin.updateUserById`, se marca `clave_cambiada = false` y se muestra la clave con el componente de credenciales de crear-usuario para copiarla: el Superadmin se la pasa al Planificador y el Planificador a su compañero. Nada más (sin correo, sin pedir la clave al planner).
- Los permisos se validan **en el caso de uso** (no solo ocultando el botón): misma empresa, no uno mismo, y para Superadmin rol objetivo = PLANIFICADOR. Cuenta desactivada: no se restablece.
- Se registra en `eventos_auditoria` (quién, a quién; nunca la clave).

### B. Códigos de operaciones
- Columnas nuevas en `empresas`, `text not null default 'EMPRESA SIN CODIGO'` (un dato, una tabla). Hoy una sola, la que tiene consumidor:
  - `codigo_registro_intervencion` (para F-40).
  - Backlog, orden de parada y demás se agregan **una por módulo cuando exista su pantalla**, con el mismo patrón (mismo default, misma validación).
- **Todas las empresas (existentes y nuevas)** quedan con `EMPRESA SIN CODIGO` hasta que su Planificador cargue el código (decidido; sin relleno de `SGIF-FOR-MTTO-40`). Efecto: tras el despliegue nadie crea intervenciones hasta cargarlo.
- `EMPRESA SIN CODIGO` es una constante única (TypeScript y SQL) que significa «no configurado».
- Perfil del Planificador (donde están «Ver perfil / Ver empresa»): opción **«Códigos de operaciones»**, modal con `useFormulario` + Zod compartido con la action + `confirmarSalida`. Muestra los valores actuales y se editan todos.
- Validación del código (Zod + función SQL): se recorta con trim, no vacío, máximo 40 caracteres, y **no puede ser** `EMPRESA SIN CODIGO` (no se puede «guardar» sin configurar).
- Solo el Planificador de la empresa edita (RLS + función `security definer` con `set search_path to ''`).
- PDF y WhatsApp leen el código vivo desde `empresas` (se quita la constante `FORMATO_F40`). Si el planner lo cambia, las intervenciones viejas se imprimen con el código nuevo (decidido).
- **Bloqueo por módulo:** al crear un registro de intervención con código = `EMPRESA SIN CODIGO`, falla con mensaje: «Tu empresa no tiene el código de registro de intervenciones. Pídele al Planificador que lo ingrese en Códigos de operaciones.» Igual para backlog u otras operaciones, cada una con su código. Validado en servidor **y** en la función SQL de creación. Se desbloquea apenas el planner lo cambia.

### C. Avisos (persistentes, no solo el primer día)
- Aviso en el layout de `(app)` (todos los módulos). **Cada pendiente se evalúa por separado y sale mientras siga pendiente; desaparece solo el que se cumple** (cambiar clave, cargar firma, cargar cada código).
- Todos los roles: clave y firma. Planificador además: códigos de operaciones con valor `EMPRESA SIN CODIGO`.
- También reaparece el de clave tras un restablecimiento (A), y el de códigos cuando se agrega un código nuevo a futuro.
- Cada ítem enlaza a su modal. Sin viajes extra en serie (los flags salen de `mi_acceso` o de consultas en paralelo dentro del presupuesto). Mientras carga: esqueleto, nunca «todo OK» falso.

## Viabilidad

Viable, tamaño medio. Riesgos controlados:
1. El valor `EMPRESA SIN CODIGO` se escribe en un solo lugar y la validación impide guardarlo como código real; el bloqueo lo compara con esa constante.
2. Restablecer clave es sensible: permisos en servidor + auditoría (sin la clave).
3. Orden de despliegue: `alter table` **antes** de publicar el código que lee la columna.

## Criterios de éxito

- Planificador restablece clave de un técnico de su empresa y ve la clave nueva una vez; no ve la acción en su propia fila; intentar vía action contra otra empresa o contra sí mismo devuelve error de dominio.
- Superadmin solo ve «Restablecer clave» en Planificadores; la action rechaza otros roles.
- Con `codigo_registro_intervencion = 'EMPRESA SIN CODIGO'`, crear intervención falla (UI, action y SQL); con código cargado, el PDF imprime ese código.
- Planificador edita los códigos y ve los valores actuales; otros roles no tienen la opción ni pueden escribir (probado con RLS).
- Usuario nuevo ve los avisos correctos por rol en todos los módulos y desaparecen al cumplir cada paso.
- No cambia: validaciones, permisos y RLS existentes; `npx tsc --noEmit`, `npx vitest run` y e2e Firefox pasan; interacciones ≤ presupuesto de viajes de REQUISITOS §3.
- Pruebas nuevas: unitarias (permisos de restablecer, bloqueo por código), integración SQL en `tests/integration/*.sql`, e2e del flujo.

## Límites (deltas)

- Siempre: SQL directo sin migraciones, guardado en `tests/integration/`; revisar `_tablas_respaldo` y `database.types.ts` a mano; esqueleto de carga y toast estándar.
- Preguntar antes: `alter table` en producción (se muestra el SQL y el impacto antes de ejecutar).
- Nunca: mostrar o registrar la clave en auditoría/logs; permitir al Superadmin restablecer roles ≠ PLANIFICADOR; relajar validaciones por tener el formulario en cliente.

## Fuera de alcance (diferido)

- Códigos de backlog, orden de parada y demás: no hay pantalla que los use todavía; se agregan con su módulo (como columna nueva cada uno, o tabla `empresa_codigos` si pasan de ~5).
- Obligar el cambio de clave/firma (bloquear navegación): se mantiene como aviso, no bloqueo.
- Enviar la clave por correo: se muestra en pantalla como en crear usuario.

## Preguntas abiertas

Ninguna: decididas el 2026-12-07 (todas las empresas con valor `EMPRESA SIN CODIGO`, códigos futuros por módulo, PDF con código vivo, restablecer con confirmación y clave generada).

Espero tu aprobación o cambios antes de pasar al plan y las tareas.
