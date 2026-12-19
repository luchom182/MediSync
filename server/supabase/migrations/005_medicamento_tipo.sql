-- Migración 005: Agregar soporte para tipo 'Medicamento' en citas (seguimiento de entrega de medicamentos)

ALTER TABLE public.citas
  DROP CONSTRAINT IF EXISTS citas_tipo_check;

ALTER TABLE public.citas
  ADD CONSTRAINT citas_tipo_check
  CHECK (tipo IN ('Consulta', 'Examen', 'Control', 'Procedimiento', 'Medicamento'));
