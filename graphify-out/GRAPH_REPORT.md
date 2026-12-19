# Graph Report - APP_CITAS  (2026-12-19)

## Corpus Check
- 54 files · ~25,423 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 350 nodes · 625 edges · 22 communities (15 shown, 7 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 35 edges (avg confidence: 0.5)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `2e4581e2`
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
- ErrorBoundary
- rules/graphify.md
- workflows/graphify.md
- frontend:app
- frontend:component:appointment-card
- architect:system-spec
- backend:controller:services
- Reglas de Evaluación Multi-Agente (Harness Reviewers) para MediSync
- ☁️ Guía de Despliegue Gratuito y Gestión de Archivos (Fotos & PDFs) - MediSync
- test-api.js
- vercel.json
- manifest.json

## God Nodes (most connected - your core abstractions)
1. `get()` - 28 edges
2. `run()` - 24 edges
3. `useToast()` - 15 edges
4. `query()` - 14 edges
5. `useAuth()` - 11 edges
6. `checkMaxLength()` - 11 edges
7. `api` - 9 edges
8. `createCita()` - 9 edges
9. `updateCita()` - 9 edges
10. `formatDateParts()` - 8 edges

## Surprising Connections (you probably didn't know these)
- `AppContent()` --calls--> `useAuth()`  [EXTRACTED]
  client/src/App.jsx → client/src/context/AuthContext.jsx
- `Navbar()` --calls--> `useAuth()`  [EXTRACTED]
  client/src/components/Navbar.jsx → client/src/context/AuthContext.jsx
- `AuthPage()` --calls--> `useAuth()`  [EXTRACTED]
  client/src/pages/AuthPage.jsx → client/src/context/AuthContext.jsx
- `getAllDocumentos()` --calls--> `query()`  [EXTRACTED]
  server/src/controllers/documentosController.js → server/src/config/database.js
- `getMe()` --calls--> `get()`  [EXTRACTED]
  server/src/controllers/authController.js → server/src/config/database.js

## Import Cycles
- None detected.

## Communities (22 total, 7 thin omitted)

### Community 0 - "DashboardPage.jsx"
Cohesion: 0.08
Nodes (44): AppointmentCard(), getStatusClass(), AppointmentDetailModal(), ESPECIALIDADES, ESTADOS, TIPOS, CalendarView(), MONTH_NAMES (+36 more)

### Community 1 - "get"
Cohesion: 0.13
Nodes (19): bcrypt, { checkMaxLength }, crypto, { get, run }, getGoogleClient(), getMe(), googleAuth(), jwt (+11 more)

### Community 2 - "dependencies"
Cohesion: 0.07
Nodes (28): bcryptjs, cors, dotenv, express, google-auth-library, jsonwebtoken, multer, pg (+20 more)

### Community 3 - "client/package.json"
Cohesion: 0.10
Nodes (20): dependencies, lucide-react, react, react-dom, devDependencies, vite, @vitejs/plugin-react, name (+12 more)

### Community 4 - "authController.js"
Cohesion: 0.07
Nodes (59): convertPlaceholdersToPg(), DATABASE_URL, get(), path, { Pool }, query(), run(), sqlite3 (+51 more)

### Community 5 - "backend:routes:api"
Cohesion: 0.13
Nodes (16): architect:db-schema, backend:config:db, backend:controller:appointments, backend:controller:auth, backend:middleware:auth, backend:middleware:security, backend:model:appointment, backend:model:user (+8 more)

### Community 6 - "app.js"
Cohesion: 0.08
Nodes (23): allowedOrigins, app, authRoutes, citasRoutes, cors, { dbMode }, documentosRoutes, dotenv (+15 more)

### Community 7 - "🏥 CitaMed & Docs Checklist - Plataforma de Gestión de Citas Médicas"
Cohesion: 0.25
Nodes (7): 1. Backend (`/server`), 2. Frontend (`/client`), 3. Pruebas QA y Seguridad, Características Principales, Ejecución en Local, Estructura del Proyecto, MediSync — Agenda Clínica Familiar

### Community 9 - "ErrorBoundary"
Cohesion: 0.09
Nodes (36): deleteDocumento(), deleteDocumentoFile(), downloadDocumentoFile(), findOwnedDocument(), getAllDocumentos(), getDocumentoFileUrl(), { query, get, run }, toggleDocumento() (+28 more)

### Community 18 - "Reglas de Evaluación Multi-Agente (Harness Reviewers) para MediSync"
Cohesion: 0.50
Nodes (3): 🚦 Matriz de Decisión de Invocación, Reglas de Evaluación Multi-Agente (Harness Reviewers) para MediSync, 🤖 Roles de Evaluación Integrados

### Community 25 - "☁️ Guía de Despliegue Gratuito y Gestión de Archivos (Fotos & PDFs) - MediSync"
Cohesion: 0.29
Nodes (6): 1. Arquitectura en la Nube, 2. Credenciales a copiar desde Supabase, 3. Desplegar el Backend en Render (Gratis), 4. Desplegar el Frontend en Vercel (Gratis), 5. Autorizar el dominio en Google Cloud Console (Login con Gmail), Guía de Despliegue Gratuito en la Nube (Vercel + Render + Supabase)

### Community 26 - "test-api.js"
Cohesion: 0.15
Nodes (13): App(), AppContent(), ErrorBoundary, BrandLogo(), getInitials(), NAV_ITEMS, Navbar(), ThemeContext (+5 more)

### Community 28 - "manifest.json"
Cohesion: 0.18
Nodes (10): background_color, description, display, icons, lang, name, scope, short_name (+2 more)

## Knowledge Gaps
- **153 isolated node(s):** `name`, `private`, `version`, `type`, `dev` (+148 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `get()` connect `authController.js` to `get`, `ErrorBoundary`?**
  _High betweenness centrality (0.020) - this node is a cross-community bridge._
- **Why does `run()` connect `authController.js` to `get`, `ErrorBoundary`, `app.js`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **What connects `name`, `private`, `version` to the rest of the system?**
  _153 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `DashboardPage.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.0847457627118644 - nodes in this community are weakly interconnected._
- **Should `get` be split into smaller, more focused modules?**
  _Cohesion score 0.13333333333333333 - nodes in this community are weakly interconnected._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.06896551724137931 - nodes in this community are weakly interconnected._
- **Should `client/package.json` be split into smaller, more focused modules?**
  _Cohesion score 0.09523809523809523 - nodes in this community are weakly interconnected._