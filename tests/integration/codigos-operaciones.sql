-- Códigos de operaciones de la empresa, restablecer clave y pendientes del usuario
-- (SPEC-cuenta-codigos-operaciones.md). Todo aditivo: no se borra ni se cambia nada existente.

-- 1. Código del registro de intervenciones (F-40). Un dato, una tabla: el PDF lo lee de aquí.
--    'EMPRESA SIN CODIGO' = no configurado: se imprime, pero no deja crear intervenciones.
--    Solo ASCII (va en el nombre del archivo descargado).
alter table public.empresas
  add column codigo_registro_intervencion text not null default 'EMPRESA SIN CODIGO'
  constraint empresas_codigo_registro_intervencion_check
    check (codigo_registro_intervencion ~ '^[A-Za-z0-9][A-Za-z0-9 ._-]{0,39}$');

-- 2. El planificador guarda los códigos de su empresa (la RLS de empresas solo deja escribir al superadmin).
create or replace function public.guardar_codigos_operaciones(p_registro_intervencion text)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_empresa uuid := public.mi_empresa_id();
  v_nuevo text := btrim(p_registro_intervencion);
  v_antes text;
begin
  if v_empresa is null or public.mi_rol() is distinct from 'PLANIFICADOR' then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  if v_nuevo is null or upper(v_nuevo) = 'EMPRESA SIN CODIGO' then
    raise exception 'codigo no valido' using errcode = '23514';
  end if;
  select codigo_registro_intervencion into v_antes from public.empresas where id = v_empresa for update;
  update public.empresas
     set codigo_registro_intervencion = v_nuevo, actualizado_en = now()
   where id = v_empresa;
  insert into public.eventos_auditoria (empresa_id, usuario_id, tabla, registro_id, accion, datos_anteriores, datos_nuevos)
  values (v_empresa, auth.uid(), 'empresas', v_empresa, 'UPDATE',
          jsonb_build_object('codigo_registro_intervencion', v_antes),
          jsonb_build_object('codigo_registro_intervencion', v_nuevo));
end
$$;
revoke execute on function public.guardar_codigos_operaciones(text) from public, anon;
grant execute on function public.guardar_codigos_operaciones(text) to authenticated;

-- 3. Sin código no se crea ninguna intervención, venga de donde venga (iniciar, registrar, cerrar OT,
--    importar). Invoker: la empresa del usuario la ve por RLS; una ajena no se ve y la RLS del insert la rechaza.
create or replace function public._intervencion_exigir_codigo()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  if exists (select 1 from public.empresas e
              where e.id = new.empresa_id
                and e.codigo_registro_intervencion = 'EMPRESA SIN CODIGO') then
    raise exception 'la empresa no tiene codigo de registro de intervencion' using errcode = 'MT007';
  end if;
  return new;
end
$$;
create trigger intervenciones_exigir_codigo
  before insert on public.intervenciones
  for each row execute function public._intervencion_exigir_codigo();

-- 4. Restablecer la clave de otra cuenta: permiso, aviso de cambiarla, sesiones vencidas y auditoría.
--    La clave nueva la pone después la app con Auth admin (nunca pasa por la base).
--    Planificador: cuentas activas de su empresa menos la suya. Superadmin: solo planificadores.
create or replace function public.restablecer_clave(p_usuario_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  u record;
begin
  select id, empresa_id, rol, persona_id, estado into u
    from public.usuarios where id = p_usuario_id for update;
  if u.id is null then
    raise exception 'cuenta no existe' using errcode = 'P0002';
  end if;
  if not ((public.es_superadmin() and u.rol = 'PLANIFICADOR')
          or (public.mi_rol() = 'PLANIFICADOR'
              and u.empresa_id = public.mi_empresa_id()
              and u.id <> auth.uid())) then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  if u.estado <> 'ACTIVA' or u.persona_id is null then
    raise exception 'cuenta sin acceso' using errcode = 'MT004';
  end if;
  update public.usuarios set debe_cambiar_clave = true, actualizado_en = now() where id = u.id;
  perform public.revocar_sesiones_usuario(u.id);
  insert into public.eventos_auditoria (empresa_id, usuario_id, tabla, registro_id, accion, datos_anteriores, datos_nuevos)
  values (u.empresa_id, auth.uid(), 'usuarios', u.id, 'UPDATE', null,
          jsonb_build_object('restablecer_clave', true));
end
$$;
revoke execute on function public.restablecer_clave(uuid) from public, anon;
grant execute on function public.restablecer_clave(uuid) to authenticated;

-- 5. Lo que le falta al usuario (hechos; qué se exige a cada rol lo decide la app).
create or replace function public.mis_pendientes()
returns table (sin_firma boolean, sin_codigos boolean)
language sql
stable
security definer
set search_path to ''
as $$
  select p.firma_archivo_id is null,
         coalesce(e.codigo_registro_intervencion = 'EMPRESA SIN CODIGO', false)
    from public.mi_acceso() a
    left join public.personas p on p.id = a.persona_id
    left join public.empresas e on e.id = a.empresa_id
   where a.habilitado
$$;
revoke execute on function public.mis_pendientes() from public, anon;
grant execute on function public.mis_pendientes() to authenticated;

-- Aplicado el 2026-12-07 (una transacción). Pruebas corridas ese día con sesiones reales de las cuentas e2e,
-- en un bloque DO que se deshace al final: a–h todas bien (f2: con código el insert pasa el trigger).
-- Pruebas:
-- a) Todas las empresas quedan en 'EMPRESA SIN CODIGO':
--    select count(*) filter (where codigo_registro_intervencion <> 'EMPRESA SIN CODIGO') from public.empresas; -- 0
-- b) Check: update public.empresas set codigo_registro_intervencion = 'mal"codigo' ...  → 23514
-- c) Técnico/supervisor/gerente: select public.guardar_codigos_operaciones('X-1'); → 42501
-- d) Planificador: select public.guardar_codigos_operaciones('EMPRESA SIN CODIGO'); → 23514
-- e) Planificador: select public.guardar_codigos_operaciones('  SGIF-FOR-MTTO-40 '); → guarda 'SGIF-FOR-MTTO-40' + evento
-- f) Insert en intervenciones con la empresa sin código → MT007
-- g) restablecer_clave: planificador sobre sí mismo → 42501; sobre otra empresa → 42501;
--    superadmin sobre un técnico → 42501; sobre un planificador → ok, debe_cambiar_clave = true
-- h) mis_pendientes(): sin firma → sin_firma = true; empresa sin código → sin_codigos = true
