# MediSync — Agenda Clínica Familiar

Plataforma web y PWA **Mobile-First** para organizar citas médicas, exámenes, controles **por agendar**, listas de requisitos y archivos clínicos privados (órdenes, historias clínicas y resultados en PDF/foto) para toda una familia desde una sola cuenta.

- **Producción (Frontend — Vercel):** https://medisync-luis-carvajal.vercel.app
- **API Backend (Render):** https://medisync-api-5c56.onrender.com/api/health
- **Base de datos y archivos privados:** Supabase PostgreSQL + Supabase Storage (`documentos-medicos`)

---

## Características Principales

- **Gestión de Núcleo Familiar:** Registra y administra integrantes (madre, padre, pareja, hijos) con etiquetas de color personalizadas y filtros por paciente.
- **4 Vistas Integradas (Sidebar en escritorio / Barra inferior en móvil):**
  - **Agenda:** Tarjeta destacada de próxima cita, pases de consulta, filtros por paciente/estado/tipo (`Consulta`, `Examen`, `Control`, `Procedimiento`, `Medicamento`) y soporte para citas **`Por agendar`** y medicamentos pendientes de entrega sin fecha confirmada.
  - **Calendario:** Vista mensual interactiva con marcadores por familiar y creación directa por fecha.
  - **Familia:** Tarjetas de cada integrante con resumen de citas activas e historial.
  - **Bóveda de Documentos:** Acceso centralizado a todos los PDFs y fotos adjuntos con enlaces firmados temporales (60 s).
- **Integraciones prácticas:** Recordatorios en **Google Calendar** (con hora local exacta y nombre del familiar) y botón **Enviar por WhatsApp** con resumen de cita y requisitos pendientes.
- **Autenticación y Seguridad:**
  - Google OAuth 2.0 verificado (`verifyIdToken`) + registro/login tradicional con `bcryptjs`.
  - Revocación real de sesiones JWT mediante `token_version` en `POST /api/auth/logout`, al cambiar contraseña o al vincular Google.
  - Protección IDOR por propietario en citas, familiares y archivos, validación por *magic bytes* en PDF/JPG/PNG/WEBP, RLS habilitado en todas las tablas de Supabase, CORS restringido, cabeceras de seguridad y rate limiting con `trust proxy`.
- **PWA Instalable:** Íconos PNG (`180×180`, `192×192`, `512×512`), `manifest.json`, Service Worker y modo claro/oscuro editorial.

---

## Estructura del Proyecto

```text
APP_CITAS/
├── client/                    # Frontend React + Vite + PWA (desplegado en Vercel)
│   ├── public/                # manifest.json, sw.js, favicon.svg e íconos PNG
│   ├── src/
│   │   ├── components/        # Navbar, AppointmentCard, CalendarView, FamilyView, DocumentsVaultView, StorageUsageCard, Modals
│   │   ├── context/           # AuthContext, ThemeContext, ToastContext
│   │   ├── hooks/             # useModalA11y (pila de modales y focus trap)
│   │   ├── pages/             # AuthPage, DashboardPage
│   │   ├── services/          # api.js (manejo 401, despertar de Render y descargas privadas)
│   │   └── utils/             # dateUtils.js, constants.js, formatters.js
│   └── vercel.json
├── server/                    # Backend Node.js + Express (desplegado en Render)
│   ├── src/
│   │   ├── config/            # database.js (PostgreSQL Supabase + respaldo SQLite local)
│   │   ├── controllers/       # auth, citas, documentos, familiares, users
│   │   ├── middlewares/       # authMiddleware (JWT + token_version), securityMiddleware, validateMiddleware
│   │   ├── routes/            # Endpoints REST /api/*
│   │   └── services/          # calendarService.js, storageService.js, usageService.js
│   ├── supabase/migrations/   # Migraciones SQL versionadas (001..008) para PostgreSQL
│   └── test-api.js            # Suite automatizada de pruebas QA y seguridad (`npm test`)
├── .github/workflows/supabase-backup.yml  # Respaldo diario cifrado AES-256 + Keep-Alive
├── docs/BACKUPS.md
├── docs/DESPLIEGUE_Y_ARCHIVOS.md
└── render.yaml
```

---

## Ejecución en Local

### 1. Backend (`/server`)
```powershell
cd server
npm install
# Copia server/.env.example a server/.env y completa tus variables
npm run dev
```
> Si `DATABASE_URL` está vacío en `server/.env`, el servidor usa automáticamente SQLite local para desarrollo offline.

### 2. Frontend (`/client`)
```powershell
cd client
npm install
# Copia client/.env.example a client/.env y agrega VITE_GOOGLE_CLIENT_ID
npm run dev
```
Abre **http://localhost:3000**.

### 3. Pruebas QA y Seguridad
```powershell
cd server
node test-api.js
```
