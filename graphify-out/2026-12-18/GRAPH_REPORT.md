# Graph Report - APP_CITAS  (2026-12-18)

## Corpus Check
- 52 files · ~24,014 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 344 nodes · 530 edges · 28 communities (20 shown, 8 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 33 edges (avg confidence: 0.5)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `889ef87e`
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
- Operations
- Reglas de Evaluación Multi-Agente (Harness Reviewers) para MediSync
- backend-reviewer.md
- docs-tests-reviewer.md
- frontend-reviewer.md
- harness-router.md
- security-rbac-reviewer.md
- scope-reviewer.md
- ☁️ Guía de Despliegue Gratuito y Gestión de Archivos (Fotos & PDFs) - MediSync
- test-api.js
- vercel.json

## God Nodes (most connected - your core abstractions)
1. `get()` - 26 edges
2. `run()` - 24 edges
3. `query()` - 12 edges
4. `useAuth()` - 11 edges
5. `useToast()` - 11 edges
6. `api` - 8 edges
7. `findOwnedDocument()` - 8 edges
8. `generateGoogleCalendarUrl()` - 8 edges
9. `deleteMedicalFile()` - 8 edges
10. `Persistent Agent Memory` - 8 edges

## Surprising Connections (you probably didn't know these)
- `AppContent()` --calls--> `useAuth()`  [EXTRACTED]
  client/src/App.jsx → client/src/context/AuthContext.jsx
- `getMe()` --calls--> `get()`  [EXTRACTED]
  server/src/controllers/authController.js → server/src/config/database.js
- `googleAuth()` --calls--> `get()`  [EXTRACTED]
  server/src/controllers/authController.js → server/src/config/database.js
- `login()` --calls--> `get()`  [EXTRACTED]
  server/src/controllers/authController.js → server/src/config/database.js
- `register()` --calls--> `get()`  [EXTRACTED]
  server/src/controllers/authController.js → server/src/config/database.js

## Import Cycles
- None detected.

## Communities (28 total, 8 thin omitted)

### Community 0 - "DashboardPage.jsx"
Cohesion: 0.09
Nodes (31): App(), AppContent(), ErrorBoundary, AppointmentCard(), AppointmentDetailModal(), ESPECIALIDADES, CreateAppointmentModal(), ALLOWED_TYPES (+23 more)

### Community 1 - "get"
Cohesion: 0.12
Nodes (21): bcrypt, { get, run }, getGoogleClient(), getMe(), googleAuth(), jwt, { JWT_SECRET }, login() (+13 more)

### Community 2 - "dependencies"
Cohesion: 0.06
Nodes (30): bcryptjs, cors, dotenv, express, google-auth-library, googleapis, jsonwebtoken, multer (+22 more)

### Community 3 - "client/package.json"
Cohesion: 0.10
Nodes (20): dependencies, lucide-react, react, react-dom, devDependencies, vite, @vitejs/plugin-react, name (+12 more)

### Community 4 - "authController.js"
Cohesion: 0.08
Nodes (53): convertPlaceholdersToPg(), DATABASE_URL, get(), path, { Pool }, query(), run(), sqlite3 (+45 more)

### Community 5 - "backend:routes:api"
Cohesion: 0.13
Nodes (16): architect:db-schema, backend:config:db, backend:controller:appointments, backend:controller:auth, backend:middleware:auth, backend:middleware:security, backend:model:appointment, backend:model:user (+8 more)

### Community 6 - "app.js"
Cohesion: 0.10
Nodes (17): allowedOrigins, app, authLimiter, authRoutes, citasRoutes, cors, { dbMode }, documentosRoutes (+9 more)

### Community 7 - "🏥 CitaMed & Docs Checklist - Plataforma de Gestión de Citas Médicas"
Cohesion: 0.20
Nodes (9): 🏛️ Arquitectura y Roles de Agentes Especializados, 🔒 Características de Seguridad & UX Destacadas, 📁 Estructura del Proyecto, 🚀 Guía de Instalación y Ejecución Local, 🏥 MediSync - Plataforma de Gestión de Citas Médicas & Checklist Documental, Paso 1: Iniciar el Servidor Backend, Paso 2: Iniciar la Aplicación Frontend, Paso 3: Ejecutar Pruebas Automatizadas QA & Security (+1 more)

### Community 8 - "usersRoutes.js"
Cohesion: 0.10
Nodes (19): 1. Understand Before Building, 2. Table Quality Standard, 3. File Structure, 4. Code Rules (from CLAUDE.md), 5. Tailwind Conventions, 6. Testing Standard, Before recommending from memory, Decision Framework (+11 more)

### Community 9 - "ErrorBoundary"
Cohesion: 0.10
Nodes (22): { ALLOWED_MIME_TYPES, MAX_FILE_SIZE_BYTES }, express, multer, router, {
  toggleDocumento,
  uploadDocumentoFile,
  getDocumentoFileUrl,
  downloadDocumentoFile,
  deleteDocumentoFile,
  deleteDocumento
}, upload, { verifyToken }, ALLOWED_MIME_TYPES (+14 more)

### Community 17 - "Operations"
Cohesion: 0.25
Nodes (7): lookup <query>, Operations, record decision, record error, Rules, summary, update <id> <field>=<value>

### Community 18 - "Reglas de Evaluación Multi-Agente (Harness Reviewers) para MediSync"
Cohesion: 0.50
Nodes (3): 🚦 Matriz de Decisión de Invocación, Reglas de Evaluación Multi-Agente (Harness Reviewers) para MediSync, 🤖 Roles de Evaluación Integrados

### Community 19 - "backend-reviewer.md"
Cohesion: 0.50
Nodes (3): Mandatory references, Output format, Review checklist

### Community 20 - "docs-tests-reviewer.md"
Cohesion: 0.50
Nodes (3): Mandatory references, Output format, Review checklist

### Community 21 - "frontend-reviewer.md"
Cohesion: 0.50
Nodes (3): Mandatory references, Output format, Review checklist

### Community 22 - "harness-router.md"
Cohesion: 0.50
Nodes (3): CRITICAL RULES, Decision rules, Output format (EXACT — do not deviate)

### Community 23 - "security-rbac-reviewer.md"
Cohesion: 0.50
Nodes (3): Mandatory references, Output format, Review checklist

### Community 25 - "☁️ Guía de Despliegue Gratuito y Gestión de Archivos (Fotos & PDFs) - MediSync"
Cohesion: 0.29
Nodes (6): 1. Arquitectura en la Nube, 2. Credenciales a copiar desde Supabase, 3. Desplegar el Backend en Render (Gratis), 4. Desplegar el Frontend en Vercel (Gratis), 5. Autorizar el dominio en Google Cloud Console (Login con Gmail), Guía de Despliegue Gratuito en la Nube (Vercel + Render + Supabase)

### Community 26 - "test-api.js"
Cohesion: 0.36
Nodes (7): app, assert, http, request(), { run }, runAudit(), uploadMultipart()

## Knowledge Gaps
- **165 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+160 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `run()` connect `authController.js` to `get`, `test-api.js`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **Why does `get()` connect `authController.js` to `get`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _165 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `DashboardPage.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.09098039215686274 - nodes in this community are weakly interconnected._
- **Should `get` be split into smaller, more focused modules?**
  _Cohesion score 0.11666666666666667 - nodes in this community are weakly interconnected._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.06451612903225806 - nodes in this community are weakly interconnected._
- **Should `client/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._