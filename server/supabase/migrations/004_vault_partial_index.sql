-- Índice parcial para acelerar consultas de la Bóveda de Documentos (solo registros con archivo adjunto)
CREATE INDEX IF NOT EXISTS documentos_vault_cita_created_idx
  ON public.documentos (cita_id, created_at DESC)
  WHERE file_path IS NOT NULL;
