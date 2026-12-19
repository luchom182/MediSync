-- Migración 003: Soporte de revocación de sesiones JWT mediante token_version
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS token_version INTEGER NOT NULL DEFAULT 1;
