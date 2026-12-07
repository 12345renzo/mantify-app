-- Importar equipos desde Excel con categorías y ubicaciones nuevas (2026-12-06).
-- Un solo viaje: primero las categorías y ubicaciones nuevas de la empresa del usuario, luego cada equipo.
-- Reemplaza a importar_equipos(jsonb) (se borra aparte, con OK del usuario).
--
-- p_datos = {
--   categorias:  [{nombre, tipo_medidor}],          -- nuevas (se saltan las que ya existen en la empresa)
--   ubicaciones: [{nombre, tipo}],                  -- nuevas (mismo nombre en cualquier tipo = ya existe)
--   filas: [{fila, codigo, categoria_id | categoria, ubicacion_id | ubicacion, marca, modelo,
--            numero_serie, id_externo, estado_operativo, horometro}]   -- *_id: guardada; nombre: nueva
-- }
-- Devuelve {filas: [{fila, accion} | {fila, error}], categorias: [nombres creados], ubicaciones: [...]}.
-- Empresa, cuenta y persona salen de la sesión (mi_empresa_id y los triggers de auditoría).

create or replace function public.importar_flota(p_datos jsonb)
returns jsonb
language plpgsql
set search_path to ''
as $$
declare
  v_empresa uuid := public.mi_empresa_id();
  v_zona text;
  f jsonb;
  v_id uuid;
  v_cat uuid;
  v_ubi uuid;
  v_actual numeric(12,2);
  v_horo numeric(12,2);
  v_accion text;
  v_cats jsonb;
  v_ubis jsonb;
  v_res jsonb := '[]'::jsonb;
begin
  if v_empresa is null or public.mi_rol() is distinct from 'PLANIFICADOR' then
    raise exception 'no autorizado' using errcode = '42501';
  end if;
  if jsonb_typeof(p_datos->'filas') <> 'array' or jsonb_array_length(p_datos->'filas') > 1000
     or jsonb_array_length(coalesce(p_datos->'categorias', '[]')) > 200
     or jsonb_array_length(coalesce(p_datos->'ubicaciones', '[]')) > 200 then
    raise exception 'demasiadas filas' using errcode = '22023';
  end if;
  select zona_horaria into v_zona from public.empresas where id = v_empresa;

  -- Nuevas: «Primera mayúscula, resto minúscula». Si ya existe (o otro la creó a la vez), no se crea.
  with nuevas as (
    select distinct on (public.normalizar_nombre(x.nombre))
           upper(left(n, 1)) || lower(substr(n, 2)) as nombre, x.tipo_medidor
      from jsonb_to_recordset(coalesce(p_datos->'categorias', '[]')) as x(nombre text, tipo_medidor text),
           lateral (select regexp_replace(btrim(x.nombre), '\s+', ' ', 'g') as n) l
     where n <> ''
  ), creadas as (
    insert into public.categorias_equipo (empresa_id, nombre, tipo_medidor)
    select v_empresa, n.nombre, n.tipo_medidor from nuevas n
     where not exists (
       select 1 from public.categorias_equipo c
        where c.empresa_id = v_empresa
          and public.normalizar_nombre(n.nombre) in (public.normalizar_nombre(c.nombre),
                                                     public.normalizar_nombre(c.nombre_flota)))
    on conflict do nothing
    returning nombre
  )
  select coalesce(jsonb_agg(nombre), '[]') into v_cats from creadas;

  with nuevas as (
    select distinct on (public.normalizar_nombre(x.nombre))
           upper(left(n, 1)) || lower(substr(n, 2)) as nombre, x.tipo
      from jsonb_to_recordset(coalesce(p_datos->'ubicaciones', '[]')) as x(nombre text, tipo text),
           lateral (select regexp_replace(btrim(x.nombre), '\s+', ' ', 'g') as n) l
     where n <> ''
  ), creadas as (
    insert into public.ubicaciones (empresa_id, nombre, tipo)
    select v_empresa, n.nombre, n.tipo from nuevas n
     where not exists (
       select 1 from public.ubicaciones u
        where u.empresa_id = v_empresa
          and public.normalizar_nombre(u.nombre) = public.normalizar_nombre(n.nombre))
    on conflict do nothing
    returning nombre
  )
  select coalesce(jsonb_agg(nombre), '[]') into v_ubis from creadas;

  -- Cada equipo en su bloque: un error no corta las demás filas.
  for f in select * from jsonb_array_elements(p_datos->'filas') loop
    begin
      v_cat := (f->>'categoria_id')::uuid;
      if v_cat is null then
        select c.id into v_cat from public.categorias_equipo c
         where c.empresa_id = v_empresa and c.activo
           and public.normalizar_nombre(c.nombre) = public.normalizar_nombre(f->>'categoria');
      end if;
      v_ubi := (f->>'ubicacion_id')::uuid;
      if v_ubi is null and f->>'ubicacion' is not null then
        select u.id into v_ubi from public.ubicaciones u
         where u.empresa_id = v_empresa and u.activo
           and public.normalizar_nombre(u.nombre) = public.normalizar_nombre(f->>'ubicacion')
         limit 1;
        if v_ubi is null then raise foreign_key_violation; end if;
      end if;
      if v_cat is null then raise foreign_key_violation; end if;

      v_horo := (f->>'horometro')::numeric;
      select id, horometro_actual into v_id, v_actual from public.equipos
       where empresa_id = v_empresa and codigo = f->>'codigo' and eliminado_en is null
       for update;
      if v_id is null then
        insert into public.equipos (empresa_id, codigo, categoria_id, ubicacion_id, marca, modelo,
                                    numero_serie, id_externo, estado_operativo)
        values (v_empresa, f->>'codigo', v_cat, v_ubi, f->>'marca', f->>'modelo',
                f->>'numero_serie', f->>'id_externo', coalesce(f->>'estado_operativo', 'OPERATIVO'))
        returning id into v_id;
        v_actual := 0;
        v_accion := 'CREADO';
      else
        -- Celda vacía = se deja lo que había.
        update public.equipos set
          categoria_id = v_cat,
          ubicacion_id = coalesce(v_ubi, ubicacion_id),
          marca = coalesce(f->>'marca', marca),
          modelo = coalesce(f->>'modelo', modelo),
          numero_serie = coalesce(f->>'numero_serie', numero_serie),
          id_externo = coalesce(f->>'id_externo', id_externo),
          estado_operativo = coalesce(f->>'estado_operativo', estado_operativo)
        where id = v_id;
        v_accion := 'ACTUALIZADO';
      end if;
      -- Mismo valor = sin lectura nueva: importar dos veces el mismo archivo no duplica nada.
      if v_horo is not null and v_horo <> v_actual then
        insert into public.lecturas_horometro (empresa_id, equipo_id, valor, fecha, origen_tipo)
        values (v_empresa, v_id, v_horo, (now() at time zone v_zona)::date, 'IMPORTACION');
      end if;
      v_res := v_res || jsonb_build_object('fila', f->'fila', 'accion', v_accion);
    exception
      when sqlstate 'MT002' then
        v_res := v_res || jsonb_build_object('fila', f->'fila', 'error', 'HOROMETRO_MENOR');
      when unique_violation then
        v_res := v_res || jsonb_build_object('fila', f->'fila', 'error', 'DUPLICADO');
      when foreign_key_violation then
        v_res := v_res || jsonb_build_object('fila', f->'fila', 'error', 'CATALOGO');
      when check_violation or invalid_text_representation or numeric_value_out_of_range then
        v_res := v_res || jsonb_build_object('fila', f->'fila', 'error', 'DATOS');
    end;
    v_id := null;
  end loop;
  return jsonb_build_object('filas', v_res, 'categorias', v_cats, 'ubicaciones', v_ubis);
end
$$;

revoke all on function public.importar_flota(jsonb) from public, anon;
grant execute on function public.importar_flota(jsonb) to authenticated, service_role;

-- Aplicado con OK del usuario (2026-12-06): la app ya usa importar_flota.
drop function public.importar_equipos(jsonb);
