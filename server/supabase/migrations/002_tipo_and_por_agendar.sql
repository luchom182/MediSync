-- Migración 002: Soporte para tipo de cita y estado 'Por agendar'

ALTER TABLE public.citas
  ADD COLUMN IF NOT EXISTS tipo TEXT NOT NULL DEFAULT 'Consulta';

ALTER TABLE public.citas
  DROP CONSTRAINT IF EXISTS citas_tipo_check;

ALTER TABLE public.citas
  ADD CONSTRAINT citas_tipo_check
  CHECK (tipo IN ('Consulta', 'Examen', 'Control', 'Procedimiento'));

ALTER TABLE public.citas
  DROP CONSTRAINT IF EXISTS citas_estado_check;

ALTER TABLE public.citas
  ADD CONSTRAINT citas_estado_check
  CHECK (estado IN ('Por agendar', 'Pendiente', 'Completada', 'Cancelada'));

ALTER TABLE public.citas
  ALTER COLUMN doctor SET DEFAULT '',
  ALTER COLUMN fecha SET DEFAULT '',
  ALTER COLUMN hora SET DEFAULT '',
  ALTER COLUMN lugar SET DEFAULT '';

CREATE INDEX IF NOT EXISTS citas_user_estado_idx ON public.citas (user_id, estado);
