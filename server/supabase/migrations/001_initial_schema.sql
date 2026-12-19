-- MediSync PostgreSQL Schema (Supabase)
-- Aplicado en proyecto MediSync (riygqqchvvbsycqnzkse)

-- 1. Tabla USERS
CREATE TABLE IF NOT EXISTS public.users (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  rol TEXT NOT NULL DEFAULT 'paciente',
  google_id TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uidx ON public.users (LOWER(email));
CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_uidx ON public.users (google_id) WHERE google_id IS NOT NULL;

-- 2. Tabla FAMILIARES (Núcleo Familiar)
CREATE TABLE IF NOT EXISTS public.familiares (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  parentesco TEXT NOT NULL,
  documento_identidad TEXT NOT NULL DEFAULT '',
  color_tag TEXT NOT NULL DEFAULT '#6366f1',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS familiares_user_id_idx ON public.familiares (user_id);

-- 3. Tabla CITAS
CREATE TABLE IF NOT EXISTS public.citas (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  familiar_id BIGINT REFERENCES public.familiares(id) ON DELETE SET NULL,
  titulo TEXT NOT NULL,
  especialidad TEXT NOT NULL,
  doctor TEXT NOT NULL,
  fecha TEXT NOT NULL,
  hora TEXT NOT NULL,
  lugar TEXT NOT NULL,
  estado TEXT NOT NULL DEFAULT 'Pendiente' CHECK (estado IN ('Pendiente', 'Completada', 'Cancelada')),
  notas TEXT NOT NULL DEFAULT '',
  google_calendar_event_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS citas_user_id_fecha_idx ON public.citas (user_id, fecha, hora);
CREATE INDEX IF NOT EXISTS citas_familiar_id_idx ON public.citas (familiar_id);

-- 4. Tabla DOCUMENTOS (Checklist + metadatos de archivo privado en Supabase Storage)
CREATE TABLE IF NOT EXISTS public.documentos (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cita_id BIGINT NOT NULL REFERENCES public.citas(id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  categoria TEXT NOT NULL DEFAULT 'Requisito',
  completado INTEGER NOT NULL DEFAULT 0 CHECK (completado IN (0, 1)),
  file_path TEXT,
  file_name TEXT,
  file_mime TEXT,
  file_size INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS documentos_cita_id_idx ON public.documentos (cita_id);

-- 5. Seguridad RLS en todas las tablas de public (acceso exclusivo desde el backend)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.familiares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.citas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documentos ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.users FROM anon, authenticated;
REVOKE ALL ON TABLE public.familiares FROM anon, authenticated;
REVOKE ALL ON TABLE public.citas FROM anon, authenticated;
REVOKE ALL ON TABLE public.documentos FROM anon, authenticated;

-- 6. Bucket privado para fotos y PDFs médicos (máx. 10 MB por archivo)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'documentos-medicos',
  'documentos-medicos',
  false,
  10485760,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;
