-- Tarea 1.2 (2026-11-30): motivos del F-40 y catálogos de prueba para "Prueba Firefox Dos SAC" (RUC 20999999994).
-- Ya aplicado. Correrlo otra vez no duplica (on conflict do nothing).

-- 1. Tres motivos nuevos del F-40 (INSPECCION, BACKLOG, CAMPANA), planificados. Igual en src/modules/intervenciones/domain/reglas-motivo.ts.
alter table public.motivos_parada drop constraint motivos_parada_codigo_check;
alter table public.motivos_parada add constraint motivos_parada_codigo_check check (codigo = any (array['PM1','PM2','PM3','PM4','MCI','MCP','MEJORATIVO','PREDICTIVO','ENGRASE','INSPECCION','BACKLOG','CAMPANA','OTROS']));
alter table public.motivos_parada alter column es_planificado set expression as (codigo = any (array['PM1','PM2','PM3','PM4','ENGRASE','PREDICTIVO','INSPECCION','BACKLOG','CAMPANA']));

-- 2. Valores (PM1 a PM4 con 4, 8, 12 y 16 h provisionales).
insert into public.motivos_parada (empresa_id, codigo, nombre, duracion_estandar_horas)
select e.id, c, n, h from public.empresas e, (values
 ('PM1','MP1 · Preventivo',4),('PM2','MP2 · Preventivo',8),('PM3','MP3 · Preventivo',12),('PM4','MP4 · Preventivo',16),
 ('MCI','Correctivo imprevisto',null),('MCP','Correctivo programado',null),('MEJORATIVO','Mantenimiento mejorativo',null),
 ('PREDICTIVO','Mantenimiento predictivo',null),('ENGRASE','Lubricación / engrase',null),('INSPECCION','Inspección',null),
 ('BACKLOG','Backlog',null),('CAMPANA','Campaña / boletín',null),('OTROS','Otro',null)) v(c,n,h)
where e.ruc = '20999999994'
on conflict do nothing;
insert into public.sistemas_mantenimiento (empresa_id, nombre, orden)
select e.id, n, o from public.empresas e, (values ('Motor',1),('Transmisión',2),('Diferencial',3),('Mandos finales',4),('Bastidor',5),
 ('Hidráulico',6),('Neumático',7),('Dirección',8),('Electrónico',9),('Eléctrico',10),('Tren de rodamiento',11),('Implementos',12),
 ('Llantas',13),('Engrase',14),('Suspensión',15),('Cabina',16),('A/C',17),('Todos',18)) v(n,o)
where e.ruc = '20999999994'
on conflict do nothing;
insert into public.ubicaciones (empresa_id, nombre, tipo, orden)
select e.id, n, t, o from public.empresas e, (values ('Taller externo','LUGAR',1),('Campo','LUGAR',2),('Taller mina','LUGAR',3),
 ('Lomadas 4','FRENTE',1),('Ampliación Lomadas 4','FRENTE',2),('Aluviales 2','FRENTE',3)) v(n,t,o)
where e.ruc = '20999999994'
on conflict do nothing;
insert into public.areas_responsables (empresa_id, nombre, tipo)
select e.id, n, t from public.empresas e, (values ('Proveedor','PARADA'),('Mantenimiento','PARADA'),('Operador','PARADA'),('Producción','PARADA'),
 ('Camabaja','DEMORA'),('Logística','DEMORA'),('Mantenimiento','DEMORA'),('Otro','DEMORA'),('Proveedor','DEMORA'),('Producción','DEMORA'),
 ('Contabilidad','DEMORA'),('Factor climático','DEMORA')) v(n,t)
where e.ruc = '20999999994'
on conflict do nothing;
