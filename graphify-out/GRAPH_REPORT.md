# Graph Report - APP_CITAS  (2026-12-19)

## Corpus Check
- 65 files · ~34,187 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 430 nodes · 781 edges · 30 communities (22 shown, 8 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 44 edges (avg confidence: 0.5)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1a7a290b`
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
- usersController.js
- test-api.js
- calendarService.js
- Copias de Seguridad Automáticas ($0/mes) — MediSync
- usersRoutes.js
- citasRoutes.js
- ☁️ Guía de Despliegue Gratuito y Gestión de Archivos (Fotos & PDFs) - MediSync
- test-api.js
- vercel.json
- manifest.json
- securityMiddleware.js

## God Nodes (most connected - your core abstractions)
1. `get()` - 30 edges
2. `run()` - 25 edges
3. `useToast()` - 15 edges
4. `query()` - 14 edges
5. `checkMaxLength()` - 14 edges
6. `useAuth()` - 12 edges
7. `useModalA11y()` - 11 edges
8. `api` - 10 edges
9. `AppointmentDetailModal()` - 9 edges
10. `createCita()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `verifyDocOwnership()` --calls--> `get()`  [EXTRACTED]
  server/src/routes/documentosRoutes.js → server/src/config/database.js
- `AppContent()` --calls--> `useAuth()`  [EXTRACTED]
  client/src/App.jsx → client/src/context/AuthContext.jsx
- `AppointmentDetailModal()` --calls--> `useToast()`  [EXTRACTED]
  client/src/components/AppointmentDetailModal.jsx → client/src/context/ToastContext.jsx
- `AppointmentDetailModal()` --calls--> `useModalA11y()`  [EXTRACTED]
  client/src/components/AppointmentDetailModal.jsx → client/src/hooks/useModalA11y.js
- `FamilyView()` --calls--> `getInitials()`  [EXTRACTED]
  client/src/components/FamilyView.jsx → client/src/utils/formatters.js

## Import Cycles
- None detected.

## Communities (30 total, 8 thin omitted)

### Community 0 - "DashboardPage.jsx"
Cohesion: 0.10
Nodes (28): AppointmentCard, AppointmentDetailModal(), buildEditForm(), summarizeDocs(), CalendarView, MONTH_NAMES, WEEKDAYS, AppointmentDetailModal (+20 more)

### Community 1 - "get"
Cohesion: 0.38
Nodes (6): { get }, getCachedTokenVersion(), jwt, setCachedTokenVersion(), tokenVersionCache, verifyToken()

### Community 2 - "dependencies"
Cohesion: 0.07
Nodes (29): bcryptjs, cors, dotenv, express, google-auth-library, jsonwebtoken, multer, pg (+21 more)

### Community 3 - "client/package.json"
Cohesion: 0.10
Nodes (20): dependencies, lucide-react, react, react-dom, devDependencies, vite, @vitejs/plugin-react, name (+12 more)

### Community 4 - "authController.js"
Cohesion: 0.07
Nodes (56): convertPlaceholdersToPg(), DATABASE_URL, get(), path, { Pool }, query(), run(), bcrypt (+48 more)

### Community 5 - "backend:routes:api"
Cohesion: 0.13
Nodes (16): architect:db-schema, backend:config:db, backend:controller:appointments, backend:controller:auth, backend:middleware:auth, backend:middleware:security, backend:model:appointment, backend:model:user (+8 more)

### Community 6 - "app.js"
Cohesion: 0.10
Nodes (16): allowedOrigins, app, authRoutes, citasRoutes, cors, crypto, { dbMode }, documentosRoutes (+8 more)

### Community 7 - "🏥 CitaMed & Docs Checklist - Plataforma de Gestión de Citas Médicas"
Cohesion: 0.25
Nodes (7): 1. Backend (`/server`), 2. Frontend (`/client`), 3. Pruebas QA y Seguridad, Características Principales, Ejecución en Local, Estructura del Proyecto, MediSync — Agenda Clínica Familiar

### Community 9 - "ErrorBoundary"
Cohesion: 0.07
Nodes (50): deleteDocumento(), deleteDocumentoFile(), downloadDocumentoFile(), findOwnedDocument(), fs, getAllDocumentos(), getDocumentoFileUrl(), { getStorageUsage, invalidateStorageUsageCache } (+42 more)

### Community 17 - "DashboardPage.jsx"
Cohesion: 0.10
Nodes (32): AppContent(), CreateAppointmentModal(), ALLOWED_TYPES, DocumentChecklist(), DocumentsVaultView(), EMPTY_FORM, FamilyManagerModal(), FamilyView() (+24 more)

### Community 18 - "Reglas de Evaluación Multi-Agente (Harness Reviewers) para MediSync"
Cohesion: 0.50
Nodes (3): 🚦 Matriz de Decisión de Invocación, Reglas de Evaluación Multi-Agente (Harness Reviewers) para MediSync, 🤖 Roles de Evaluación Integrados

### Community 19 - "usersController.js"
Cohesion: 0.12
Nodes (19): bcrypt, { checkMaxLength }, { get, run }, { getStorageUsage }, getStorageUsageHandler(), jwt, { JWT_SECRET, invalidateTokenVersionCache }, BUCKET_NAME (+11 more)

### Community 20 - "test-api.js"
Cohesion: 0.36
Nodes (7): app, assert, http, request(), { run }, runAudit(), uploadMultipart()

### Community 21 - "calendarService.js"
Cohesion: 0.22
Nodes (8): validateNumericId(), { createRateLimiter }, express, { getFamiliares, createFamiliar, updateFamiliar, deleteFamiliar }, router, { validateNumericId }, { verifyToken }, writeLimiter

### Community 22 - "Copias de Seguridad Automáticas ($0/mes) — MediSync"
Cohesion: 0.40
Nodes (4): Copias de Seguridad Automáticas ($0/mes) — MediSync, Cómo restaurar un backup (DR Drill), Qué hace el workflow cada día (02:00 AM Colombia), Secretos a configurar en GitHub (`Settings → Secrets and variables → Actions`)

### Community 23 - "usersRoutes.js"
Cohesion: 0.22
Nodes (8): getProfile(), { createRateLimiter }, express, { getProfile, updateProfile, getStorageUsageHandler }, profileUpdateLimiter, router, storageUsageLimiter, { verifyToken }

### Community 24 - "citasRoutes.js"
Cohesion: 0.22
Nodes (8): { addDocumento }, { createRateLimiter }, express, { getCitas, getCitaById, createCita, updateCita, deleteCita }, router, { validateNumericId }, { verifyToken }, writeLimiter

### Community 25 - "☁️ Guía de Despliegue Gratuito y Gestión de Archivos (Fotos & PDFs) - MediSync"
Cohesion: 0.29
Nodes (6): 1. Arquitectura en la Nube, 2. Credenciales a copiar desde Supabase, 3. Desplegar el Backend en Render (Gratis), 4. Desplegar el Frontend en Vercel (Gratis), 5. Autorizar el dominio en Google Cloud Console (Login con Gmail), Guía de Despliegue Gratuito en la Nube (Vercel + Render + Supabase)

### Community 26 - "test-api.js"
Cohesion: 0.12
Nodes (13): App(), AuthPage, DashboardPage, ErrorBoundary, BrandLogo(), NAV_ITEMS, Navbar, ThemeContext (+5 more)

### Community 28 - "manifest.json"
Cohesion: 0.18
Nodes (10): background_color, description, display, icons, lang, name, scope, short_name (+2 more)

### Community 29 - "securityMiddleware.js"
Cohesion: 0.50
Nodes (3): createRateLimiter(), noStoreHeader(), securityHeaders()

## Knowledge Gaps
- **193 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+188 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `get()` connect `authController.js` to `ErrorBoundary`, `usersController.js`, `get`, `usersRoutes.js`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._
- **Why does `run()` connect `authController.js` to `ErrorBoundary`, `usersController.js`, `test-api.js`?**
  _High betweenness centrality (0.015) - this node is a cross-community bridge._
- **Why does `useAuth()` connect `DashboardPage.jsx` to `DashboardPage.jsx`, `test-api.js`?**
  _High betweenness centrality (0.006) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _193 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `DashboardPage.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1021021021021021 - nodes in this community are weakly interconnected._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.06666666666666667 - nodes in this community are weakly interconnected._
- **Should `client/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._