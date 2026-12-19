# Graph Report - APP_CITAS  (2026-12-19)

## Corpus Check
- 57 files · ~28,800 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 385 nodes · 678 edges · 26 communities (18 shown, 8 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 40 edges (avg confidence: 0.5)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `009658a5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- DashboardPage.jsx
- get
- dependencies
- client/package.json
- authController.js
- backend:routes:api
- app.js
- 🏥 CitaMed & Docs Checklist - Plataforma de Gestión de Citas Médicas
- usersRoutes.js
- ErrorBoundary
- rules/graphify.md
- workflows/graphify.md
- frontend:app
- frontend:component:appointment-card
- architect:system-spec
- backend:controller:services
- DashboardPage.jsx
- Reglas de Evaluación Multi-Agente (Harness Reviewers) para MediSync
- authMiddleware.js
- test-api.js
- calendarService.js
- ☁️ Guía de Despliegue Gratuito y Gestión de Archivos (Fotos & PDFs) - MediSync
- test-api.js
- vercel.json
- manifest.json

## God Nodes (most connected - your core abstractions)
1. `get()` - 28 edges
2. `run()` - 25 edges
3. `useToast()` - 15 edges
4. `query()` - 14 edges
5. `checkMaxLength()` - 13 edges
6. `useAuth()` - 11 edges
7. `api` - 9 edges
8. `createCita()` - 9 edges
9. `updateCita()` - 9 edges
10. `verifyToken()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `AppContent()` --calls--> `useAuth()`  [EXTRACTED]
  client/src/App.jsx → client/src/context/AuthContext.jsx
- `AppointmentDetailModal()` --calls--> `useToast()`  [EXTRACTED]
  client/src/components/AppointmentDetailModal.jsx → client/src/context/ToastContext.jsx
- `CreateAppointmentModal()` --calls--> `getLocalTodayYmd()`  [EXTRACTED]
  client/src/components/CreateAppointmentModal.jsx → client/src/utils/dateUtils.js
- `FamilyManagerModal()` --calls--> `useToast()`  [EXTRACTED]
  client/src/components/FamilyManagerModal.jsx → client/src/context/ToastContext.jsx
- `FamilyView()` --calls--> `getInitials()`  [EXTRACTED]
  client/src/components/FamilyView.jsx → client/src/utils/formatters.js

## Import Cycles
- None detected.

## Communities (26 total, 8 thin omitted)

### Community 0 - "DashboardPage.jsx"
Cohesion: 0.13
Nodes (22): CreateAppointmentModal(), ALLOWED_TYPES, DocumentChecklist(), DocumentsVaultView(), EMPTY_FORM, FamilyManagerModal(), FamilyView(), ProfileModal() (+14 more)

### Community 1 - "get"
Cohesion: 0.13
Nodes (22): bcrypt, { checkMaxLength }, crypto, { get, run }, getGoogleClient(), getMe(), googleAuth(), jwt (+14 more)

### Community 2 - "dependencies"
Cohesion: 0.07
Nodes (29): bcryptjs, cors, dotenv, express, google-auth-library, jsonwebtoken, multer, pg (+21 more)

### Community 3 - "client/package.json"
Cohesion: 0.10
Nodes (20): dependencies, lucide-react, react, react-dom, devDependencies, vite, @vitejs/plugin-react, name (+12 more)

### Community 4 - "authController.js"
Cohesion: 0.08
Nodes (57): convertPlaceholdersToPg(), DATABASE_URL, get(), path, { Pool }, query(), run(), createCita() (+49 more)

### Community 5 - "backend:routes:api"
Cohesion: 0.13
Nodes (16): architect:db-schema, backend:config:db, backend:controller:appointments, backend:controller:auth, backend:middleware:auth, backend:middleware:security, backend:model:appointment, backend:model:user (+8 more)

### Community 6 - "app.js"
Cohesion: 0.06
Nodes (30): allowedOrigins, app, authRoutes, citasRoutes, cors, { dbMode }, documentosRoutes, dotenv (+22 more)

### Community 7 - "🏥 CitaMed & Docs Checklist - Plataforma de Gestión de Citas Médicas"
Cohesion: 0.25
Nodes (7): 1. Backend (`/server`), 2. Frontend (`/client`), 3. Pruebas QA y Seguridad, Características Principales, Ejecución en Local, Estructura del Proyecto, MediSync — Agenda Clínica Familiar

### Community 9 - "ErrorBoundary"
Cohesion: 0.15
Nodes (16): ALLOWED_MIME_TYPES, BUCKET_NAME, { createClient }, crypto, ensureLocalDir(), fs, hasValidMagicBytes(), LOCAL_UPLOADS_DIR (+8 more)

### Community 17 - "DashboardPage.jsx"
Cohesion: 0.10
Nodes (29): AppointmentCard, AppointmentDetailModal(), buildEditForm(), summarizeDocs(), CalendarView(), MONTH_NAMES, toYmd(), WEEKDAYS (+21 more)

### Community 18 - "Reglas de Evaluación Multi-Agente (Harness Reviewers) para MediSync"
Cohesion: 0.50
Nodes (3): 🚦 Matriz de Decisión de Invocación, Reglas de Evaluación Multi-Agente (Harness Reviewers) para MediSync, 🤖 Roles de Evaluación Integrados

### Community 19 - "authMiddleware.js"
Cohesion: 0.12
Nodes (18): bcrypt, { checkMaxLength }, { get, run }, getProfile(), jwt, { JWT_SECRET, invalidateTokenVersionCache }, { get }, getCachedTokenVersion() (+10 more)

### Community 20 - "test-api.js"
Cohesion: 0.36
Nodes (7): app, assert, http, request(), { run }, runAudit(), uploadMultipart()

### Community 21 - "calendarService.js"
Cohesion: 0.70
Nodes (4): buildEventText(), buildLocalCalendarInterval(), generateGoogleCalendarUrl(), pad2()

### Community 25 - "☁️ Guía de Despliegue Gratuito y Gestión de Archivos (Fotos & PDFs) - MediSync"
Cohesion: 0.29
Nodes (6): 1. Arquitectura en la Nube, 2. Credenciales a copiar desde Supabase, 3. Desplegar el Backend en Render (Gratis), 4. Desplegar el Frontend en Vercel (Gratis), 5. Autorizar el dominio en Google Cloud Console (Login con Gmail), Guía de Despliegue Gratuito en la Nube (Vercel + Render + Supabase)

### Community 26 - "test-api.js"
Cohesion: 0.13
Nodes (15): App(), AppContent(), AuthPage, DashboardPage, ErrorBoundary, BrandLogo(), NAV_ITEMS, Navbar() (+7 more)

### Community 28 - "manifest.json"
Cohesion: 0.18
Nodes (10): background_color, description, display, icons, lang, name, scope, short_name (+2 more)

## Knowledge Gaps
- **168 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+163 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `get()` connect `authController.js` to `get`, `authMiddleware.js`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **Why does `run()` connect `authController.js` to `get`, `authMiddleware.js`, `test-api.js`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `test-api.js` to `DashboardPage.jsx`, `DashboardPage.jsx`?**
  _High betweenness centrality (0.006) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _168 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `DashboardPage.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1265597147950089 - nodes in this community are weakly interconnected._
- **Should `get` be split into smaller, more focused modules?**
  _Cohesion score 0.13405797101449277 - nodes in this community are weakly interconnected._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._