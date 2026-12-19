-- Migración 008: Incluir file_size en índice parcial de bóveda para Index-Only Scans en usageService

DROP INDEX IF EXISTS public.documentos_vault_files_idx;

CREATE INDEX IF NOT EXISTS documentos_vault_files_idx
  ON public.documentos (cita_id, created_at DESC, id DESC)
  INCLUDE (file_size)
  WHERE file_path IS NOT NULL;
