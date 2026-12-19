-- Migración 007: Eliminar índice parcial duplicado creado en migración 004

DROP INDEX IF EXISTS public.documentos_vault_cita_created_idx;
