# Guía de Despliegue Gratuito en la Nube (Vercel + Render + Supabase)

Arquitectura oficial de producción de **MediSync** (Opción 2): 100% gratuita, con PostgreSQL gestionado y almacenamiento privado con URLs firmadas para fotos y PDFs médicos.

---

## 1. Arquitectura en la Nube

| Capa | Servicio | Proyecto / Recurso |
| :--- | :--- | :--- |
| **Frontend (React + Vite)** | **Vercel** | Directorio raíz `client/` (`client/vercel.json`) |
| **Backend (Node + Express)** | **Render** | Blueprint `render.yaml` (`rootDir: server`) |
| **Base de Datos (PostgreSQL)** | **Supabase** | Proyecto `MediSync` (`riygqqchvvbsycqnzkse`, región `us-east-1`) |
| **Fotos y PDFs Médicos** | **Supabase Storage** | Bucket privado `documentos-medicos` (máx. 10 MB, URLs firmadas 60 s) |

---

## 2. Credenciales a copiar desde Supabase

Tu proyecto Supabase ya tiene las tablas (`users`, `familiares`, `citas`, `documentos`), RLS activado y el bucket privado `documentos-medicos` creados. Solo necesitas copiar 2 valores secretos desde el panel de Supabase:

1. **`DATABASE_URL`**:
   - Entra a [Supabase Dashboard → MediSync](https://supabase.com/dashboard/project/riygqqchvvbsycqnzkse) → botón **Connect** (arriba) → pestaña **Transaction pooler** → copia el URI PostgreSQL y reemplaza `[YOUR-PASSWORD]` por la contraseña de tu base de datos.
2. **`SUPABASE_SERVICE_ROLE_KEY`**:
   - Entra a **Project Settings → API Keys** → copia la clave **`service_role`** (o **Secret key**). *Nunca la pongas en el frontend.*

---

## 3. Desplegar el Backend en Render (Gratis)

1. Crea una cuenta en [render.com](https://render.com) conectada a tu GitHub (`luchom182/MediSync`).
2. Selecciona **New + → Blueprint** y elige el repositorio `MediSync` (usará [render.yaml](../render.yaml) automáticamente).
3. Completa las variables secretas que Render te pedirá:
   - `DATABASE_URL`: URI del Transaction Pooler de Supabase.
   - `PG_SSL_CA` *(opcional recomendada)*: certificado CA oficial de Supabase (PEM) para verificación TLS estricta del servidor PostgreSQL.
   - `SUPABASE_SERVICE_ROLE_KEY`: clave secreta de Supabase.
   - `GOOGLE_CLIENT_ID`: `477405131580-9btb8p23cunpgb4jppktthcv6d579hkf.apps.googleusercontent.com`
   - `CORS_ORIGIN`: tu URL de Vercel (ej. `https://medisync.vercel.app`) una vez desplegado el frontend.
4. Al terminar, Render te dará una URL como `https://medisync-api.onrender.com`. Comprueba `https://medisync-api.onrender.com/api/health` (en producción responde `{"status":"OK","timestamp":"..."}`).

---

## 4. Desplegar el Frontend en Vercel (Gratis)

1. Crea una cuenta en [vercel.com](https://vercel.com) e importa `luchom182/MediSync`.
2. En **Root Directory**, selecciona **`client`**.
3. Agrega estas 2 variables de entorno:
   - `VITE_API_URL`: `https://medisync-api.onrender.com/api` (la URL real de tu backend en Render).
   - `VITE_GOOGLE_CLIENT_ID`: `477405131580-9btb8p23cunpgb4jppktthcv6d579hkf.apps.googleusercontent.com`
4. Haz clic en **Deploy**.
5. Regresa a Render y pon tu URL final de Vercel en `CORS_ORIGIN` (sin barra al final, ej. `https://medisync.vercel.app`).

---

## 5. Autorizar el dominio en Google Cloud Console (Login con Gmail)

1. Abre [Google Cloud Console → Clientes OAuth](https://console.cloud.google.com/auth/clients).
2. Edita tu cliente **MediSync Client**.
3. En **Orígenes de JavaScript autorizados**, agrega tu nueva URL HTTPS de Vercel (ej. `https://medisync.vercel.app`) y guarda.
