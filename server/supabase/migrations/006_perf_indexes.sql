-- Migración 006: Índices de rendimiento para consultas de citas por familiar y bóveda de documentos

CREATE INDEX IF NOT EXISTS citas_user_familiar_idx
  ON public.citas (user_id, familiar_id);

DROP INDEX IF EXISTS public.documentos_vault_files_idx;

CREATE INDEX IF NOT EXISTS documentos_vault_files_idx
  ON public.documentos (cita_id, created_at DESC, id DESC)
  WHERE file_path IS NOT NULL;
