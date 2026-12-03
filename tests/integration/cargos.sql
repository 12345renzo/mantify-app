-- Catálogo de cargos por empresa (aplicado el 2026-12-03).
-- personas.cargo_id es obligatorio al crear. El paso 2 (abajo) quitó personas.cargo: el nombre se lee de cargos.

create table public.cargos (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid not null references public.empresas(id),
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  -- FK simple: el superadmin (sin empresa) también crea el cargo del primer planificador.
  creado_por uuid references public.usuarios(id),
  actualizado_por uuid references public.usuarios(id),
  creado_por_persona uuid references public.personas(id),
  actualizado_por_persona uuid references public.personas(id),
  unique (id, empresa_id)
);
create unique index cargos_nombre_uidx on public.cargos (empresa_id, public.normalizar_nombre(nombre));

create trigger cargos_auditar before insert or update on public.cargos
  for each row execute function public.catalogo_auditar();
create trigger zz_persona_auditar before insert or update on public.cargos
  for each row execute function public.persona_auditar();

alter table public.cargos enable row level security;
create policy cargos_select on public.cargos for select
  using (public.es_superadmin() or empresa_id = (select public.mi_empresa_id()));
create policy cargos_insert on public.cargos for insert
  with check (empresa_id = (select public.mi_empresa_id()) and (select public.mi_rol()) = 'PLANIFICADOR');
create policy cargos_update on public.cargos for update
  using (empresa_id = (select public.mi_empresa_id()) and (select public.mi_rol()) = 'PLANIFICADOR')
  with check (empresa_id = (select public.mi_empresa_id()) and (select public.mi_rol()) = 'PLANIFICADOR');
revoke all on public.cargos from anon;

-- Cargos ya escritos: uno por nombre distinto en cada empresa.
insert into public.cargos (empresa_id, nombre)
select distinct on (empresa_id, public.normalizar_nombre(cargo)) empresa_id, btrim(cargo)
from public.personas where nullif(btrim(cargo), '') is not null
order by empresa_id, public.normalizar_nombre(cargo), btrim(cargo);

alter table public.personas add column cargo_id uuid;
update public.personas p set cargo_id = c.id from public.cargos c
where c.empresa_id = p.empresa_id and public.normalizar_nombre(c.nombre) = public.normalizar_nombre(p.cargo);
alter table public.personas add constraint personas_cargo_fkey
  foreign key (cargo_id, empresa_id) references public.cargos(id, empresa_id);
create index personas_cargo_idx on public.personas (cargo_id);

-- Resuelve el cargo de la persona: el elegido (cargo_id) o uno nuevo escrito en «Otro» (cargo, sin cargo_id),
-- que se crea en la empresa o reutiliza el que ya tenga ese nombre. Security definer: el superadmin crea el
-- primer cargo de la empresa; la fila de la persona la sigue validando su RLS (si falla, nada se guarda).
create function public.persona_cargo() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_activo boolean;
begin
  if new.cargo_id is null and nullif(btrim(new.cargo), '') is not null then
    select id into new.cargo_id from public.cargos
    where empresa_id = new.empresa_id and public.normalizar_nombre(nombre) = public.normalizar_nombre(new.cargo);
    if new.cargo_id is null then
      insert into public.cargos (empresa_id, nombre) values (new.empresa_id, btrim(new.cargo)) returning id into new.cargo_id;
    end if;
  end if;
  if new.cargo_id is null then
    raise exception 'cargo_requerido' using errcode = '23502';
  end if;
  select nombre, activo into new.cargo, v_activo from public.cargos
  where id = new.cargo_id and empresa_id = new.empresa_id;
  -- Un cargo desactivado no se asigna a nadie nuevo; quien ya lo tiene lo conserva.
  if tg_op = 'INSERT' or new.cargo_id is distinct from old.cargo_id then
    if v_activo is distinct from true then
      raise exception 'cargo_inactivo' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger personas_cargo before insert or update of cargo_id, cargo on public.personas
  for each row execute function public.persona_cargo();

-- Renombrar un cargo cambia el nombre en todas sus personas.
create function public.cargo_renombrar() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.personas set cargo = new.nombre where cargo_id = new.id;
  return null;
end $$;
create trigger cargos_renombrar after update of nombre on public.cargos
  for each row when (old.nombre is distinct from new.nombre) execute function public.cargo_renombrar();
revoke execute on function public.persona_cargo(), public.cargo_renombrar() from public, anon, authenticated;

-- Paso 2 (aplicado el 2026-12-03): personas guarda solo cargo_id; el nombre se lee de cargos por la foránea.
-- «Otro…» llama antes a cargo_asegurar, que crea el cargo en la empresa (o reutiliza el del mismo nombre).
drop trigger cargos_renombrar on public.cargos;
drop function public.cargo_renombrar();
drop trigger personas_cargo on public.personas;

create or replace function public.persona_cargo() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.cargo_id is null then
    raise exception 'cargo_requerido' using errcode = '23502';
  end if;
  -- Un cargo desactivado no se asigna a nadie nuevo; quien ya lo tiene lo conserva.
  if (tg_op = 'INSERT' or new.cargo_id is distinct from old.cargo_id)
     and not exists (select 1 from public.cargos where id = new.cargo_id and activo) then
    raise exception 'cargo_inactivo' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger personas_cargo before insert or update of cargo_id on public.personas
  for each row execute function public.persona_cargo();

create function public.cargo_asegurar(p_empresa uuid, p_nombre text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_activo boolean;
begin
  -- El superadmin crea el primer cargo de una empresa; el planificador, los de la suya.
  if not (public.es_superadmin() or (p_empresa = public.mi_empresa_id() and public.mi_rol() = 'PLANIFICADOR')) then
    raise exception 'sin permiso' using errcode = '42501';
  end if;
  insert into public.cargos (empresa_id, nombre) values (p_empresa, btrim(p_nombre))
  on conflict (empresa_id, public.normalizar_nombre(nombre)) do nothing
  returning id into v_id;
  if v_id is null then
    select id, activo into v_id, v_activo from public.cargos
    where empresa_id = p_empresa and public.normalizar_nombre(nombre) = public.normalizar_nombre(p_nombre);
    if not v_activo then raise exception 'cargo_inactivo' using errcode = '23514'; end if;
  end if;
  return v_id;
end $$;
revoke execute on function public.cargo_asegurar(uuid, text) from public, anon;
grant execute on function public.cargo_asegurar(uuid, text) to authenticated, service_role;

create or replace function public._intervencion_firmar(p_empresa uuid, p_id uuid, p_tipo text, p_uid uuid, p_persona uuid)
 returns void language plpgsql security definer set search_path to '' as $function$
declare v_archivo uuid; v_nombre text; v_cargo text; v_hash text;
begin
  select pe.firma_archivo_id, pe.nombres || ' ' || pe.apellidos, c.nombre into v_archivo, v_nombre, v_cargo
    from public.personas pe left join public.cargos c on c.id = pe.cargo_id
   where pe.id = p_persona and pe.empresa_id = p_empresa;
  if v_archivo is null then raise exception 'sin_firma' using errcode = '23514'; end if;
  select encode(sha256(convert_to(to_jsonb(i)::text, 'UTF8')), 'hex') into v_hash from public.intervenciones i where i.id = p_id;
  update public.intervencion_firmas set vigente = false where intervencion_id = p_id and tipo = p_tipo and vigente;
  insert into public.intervencion_firmas (empresa_id, intervencion_id, tipo, usuario_id, persona_id, nombre_firmante, cargo, archivo_id, hash_contenido)
  values (p_empresa, p_id, p_tipo, p_uid, p_persona, v_nombre, v_cargo, v_archivo, v_hash);
end $function$;

create or replace function public.supervisores_para_intervenciones()
 returns table(id uuid, nombre text, cargo text, tiene_firma boolean)
 language sql stable security definer set search_path to '' as $function$
  select u.id, pe.nombres || ' ' || pe.apellidos, c.nombre, pe.firma_archivo_id is not null
    from public.usuarios u join public.personas pe on pe.id = u.persona_id
    left join public.cargos c on c.id = pe.cargo_id
   where u.empresa_id = (select public.mi_empresa_id()) and u.rol = 'SUPERVISOR' and u.estado = 'ACTIVA'
     and (select public.mi_rol()) in ('PLANIFICADOR','SUPERVISOR','TECNICO','GERENTE')
   order by pe.apellidos, pe.nombres;
$function$;

alter table public.personas drop column cargo;

-- ═══ Paso 3 (aplicado el 2026-12-03): la firma guarda cargo_id, el nombre sale por join ═══
alter table public.intervencion_firmas add column if not exists cargo_id uuid;
alter table public.intervencion_firmas add constraint intervencion_firmas_cargo_fkey
  foreign key (cargo_id, empresa_id) references public.cargos (id, empresa_id);
create index if not exists intervencion_firmas_cargo_idx on public.intervencion_firmas (cargo_id);
-- Firmas existentes: el cargo con el que se guardó (por nombre); si no guardó, el de la persona.
update public.intervencion_firmas f set cargo_id = coalesce(
  (select c.id from public.cargos c where c.empresa_id = f.empresa_id
     and f.cargo is not null and public.normalizar_nombre(c.nombre) = public.normalizar_nombre(f.cargo) limit 1),
  (select pe.cargo_id from public.personas pe where pe.id = f.persona_id))
where f.cargo_id is null;
-- _intervencion_firmar: inserta pe.cargo_id en cargo_id (ya no el nombre).
-- intervencion_detalle: 'cargo', (select c.nombre from public.cargos c where c.id = f.cargo_id)
alter table public.intervencion_firmas drop column cargo; -- aplicado el 2026-12-03 (0 firmas con texto sin cargo_id)

-- ═══ Paso 4 (aplicado el 2026-12-03): el respaldo incluye cargos y las tablas de intervenciones que faltaban ═══
-- _tablas_respaldo: se agregó a la lista 'EMPRESA' →
--   'cargos','intervencion_analisis','intervencion_firmas','intervencion_historial_vb',
--   'intervencion_materiales','intervencion_pendientes','intervencion_sistemas','intervencion_tareas'
-- Verificado con tests/integration/reportes.sql: punto 6 «tablas sin decidir: ninguna».
