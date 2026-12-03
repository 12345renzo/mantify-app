-- Aplicado el 2026-12-03: el superadmin reemplaza el logo de una empresa en un solo viaje (upload con upsert).
-- Misma condición que las políticas de subir/borrar/leer el logo: bucket «archivos», carpeta {empresa}/logo.
create policy archivos_logo_superadmin_actualizar on storage.objects for update to authenticated
  using (bucket_id = 'archivos' and (storage.foldername(name))[2] = 'logo' and (select public.es_superadmin()))
  with check (bucket_id = 'archivos' and (storage.foldername(name))[2] = 'logo' and (select public.es_superadmin()));
