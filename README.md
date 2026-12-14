<div align="center">

<img src="./docs/assets/atempo-hero.svg" alt="Atempo Control — Plataforma de Asistencia Biométrica" width="100%" />

<br/>

<a href="#instalación-rápida">
  <img src="https://readme-typing-svg.demolab.com?font=Plus+Jakarta+Sans&weight=700&size=20&duration=3000&pause=900&color=EA580C&center=true&vCenter=true&width=720&lines=Sistema+de+Dise%C3%B1o+Stone+%2B+Terracota+%C2%B7+WCAG+AA;Coreograf%C3%ADa+GSAP+%2B+ScrollTrigger+y+Micro-interacciones+GPU;Entradas%2C+salidas%2C+tardanzas+y+exportaci%C3%B3n+CSV+en+1+clic;Modo+Demo+Interactivo+100%25+persistente+sin+backend" alt="Atempo Control Typing Banner" />
</a>

<p>
  <img src="https://img.shields.io/badge/React_18-1C1917?style=for-the-badge&logo=react&logoColor=F97316" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-1C1917?style=for-the-badge&logo=typescript&logoColor=F97316" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind_v4-1C1917?style=for-the-badge&logo=tailwindcss&logoColor=F97316" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/GSAP-1C1917?style=for-the-badge&logo=greensock&logoColor=10B981" alt="GSAP" />
  <img src="https://img.shields.io/badge/FastAPI-1C1917?style=for-the-badge&logo=fastapi&logoColor=10B981" alt="FastAPI" />
  <img src="https://img.shields.io/badge/PostgreSQL-1C1917?style=for-the-badge&logo=postgresql&logoColor=F5F5F4" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Supabase-1C1917?style=for-the-badge&logo=supabase&logoColor=10B981" alt="Supabase" />
  <img src="https://img.shields.io/badge/Alembic-1C1917?style=for-the-badge&logo=sqlalchemy&logoColor=F97316" alt="Alembic" />
</p>

<p>
  <img src="https://img.shields.io/badge/Bundle_Inicial-397_kB-059669?style=flat-square" alt="Bundle Inicial" />
  <img src="https://img.shields.io/badge/npm_audit-0_vulnerabilidades-059669?style=flat-square" alt="0 Vulnerabilidades" />
  <img src="https://img.shields.io/badge/Contraste-WCAG_AA-EA580C?style=flat-square" alt="WCAG AA" />
  <img src="https://img.shields.io/badge/Demo_Offline-100%25_Interactiva-A16207?style=flat-square" alt="Demo Interactiva" />
</p>

<p>
  <a href="#sistema-de-diseño-stone--terracota">Design System</a> ·
  <a href="#características-clave">Características</a> ·
  <a href="#arquitectura-y-flujo-diario">Arquitectura</a> ·
  <a href="#instalación-rápida">Instalación</a> ·
  <a href="#endpoints-de-la-api">API REST</a> ·
  <a href="#privacidad-y-seguridad">Seguridad</a>
</p>

</div>

---

## Sistema de Diseño (Stone + Terracota)

Construido siguiendo principios de **Design Engineering** (precisión operativa, contraste accesible **WCAG AA** y animaciones *GPU-composited* con soporte `prefers-reduced-motion`):

| Rol | Token | Claro | Oscuro | Uso |
| :--- | :--- | :---: | :---: | :--- |
| **Canvas** | `--background` | ![#FAFAF9](https://img.shields.io/badge/%20-%23FAFAF9-FAFAF9?style=flat-square) `#FAFAF9` | ![#0C0A09](https://img.shields.io/badge/%20-%230C0A09-0C0A09?style=flat-square) `#0C0A09` | Fondo principal Stone cálido |
| **Superficie** | `--card` | ![#FFFFFF](https://img.shields.io/badge/%20-%23FFFFFF-FFFFFF?style=flat-square) `#FFFFFF` | ![#141210](https://img.shields.io/badge/%20-%23141210-141210?style=flat-square) `#141210` | Tarjetas, sidebar y tablas |
| **Acento** | `--primary` | ![#EA580C](https://img.shields.io/badge/%20-%23EA580C-EA580C?style=flat-square) `#EA580C` | ![#F97316](https://img.shields.io/badge/%20-%23F97316-F97316?style=flat-square) `#F97316` | CTAs principales, foco e isotipo |
| **A tiempo** | `--success` | ![#059669](https://img.shields.io/badge/%20-%23059669-059669?style=flat-square) `#059669` | ![#10B981](https://img.shields.io/badge/%20-%2310B981-10B981?style=flat-square) `#10B981` | Entradas puntuales y cámara activa |
| **Tardanza** | `--warning` | ![#A16207](https://img.shields.io/badge/%20-%23A16207-A16207?style=flat-square) `#A16207` | ![#EAB308](https://img.shields.io/badge/%20-%23EAB308-EAB308?style=flat-square) `#EAB308` | Minutos de tardanza y Modo Demo |
| **Error** | `--destructive` | ![#DC2626](https://img.shields.io/badge/%20-%23DC2626-DC2626?style=flat-square) `#DC2626` | ![#EF4444](https://img.shields.io/badge/%20-%23EF4444-EF4444?style=flat-square) `#EF4444` | Errores y acciones destructivas |

* **Tipografía de 3 roles:** `Plus Jakarta Sans` (títulos con tracking `-0.025em`), `Inter` (interfaz legible) y `JetBrains Mono` (`tabular-nums` en relojes, métricas, porcentajes y horas trabajadas).
* **Motion y Rendimiento:** Coreografía **GSAP + ScrollTrigger** en la Landing (`Persuade`), transiciones táctiles `< 200ms` con `--ease-out` y `active:scale-[0.97]` en el Dashboard (`Operate`), escáner con animación `translateY` en GPU, y *code-splitting* con `React.lazy`.

---

## Características Clave

<table>
  <tr>
    <td width="50%">
      <h3>Marcación Diaria Inteligente</h3>
      <p>Registra automáticamente <code>CHECK_IN</code> y <code>CHECK_OUT</code> según el historial del día y la zona horaria de tu empresa, con protección anti-rebote configurable.</p>
    </td>
    <td width="50%">
      <h3>Puntualidad y Horas Trabajadas</h3>
      <p>Compara cada entrada contra la hora esperada y minutos de tolerancia (<code>ON_TIME</code> / <code>LATE</code>) y calcula automáticamente las horas acumuladas al salir.</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <h3>Privacidad por Diseño (0 Fotos)</h3>
      <p>No se guarda ninguna fotografía del personal. Únicamente se almacenan embeddings numéricos (<code>VGG-Face</code>) aislados por organización.</p>
    </td>
    <td width="50%">
      <h3>Modo Demo Persistente en 1 Clic</h3>
      <p>Explora áreas, registro con cámara, escáner, KPIs reales y exportación CSV directo en Vercel gracias a <code>demoStore</code> en <code>localStorage</code> (con botón de reinicio).</p>
    </td>
  </tr>
</table>

> [!TIP]
> **¿Quieres probarlo sin configurar base de datos?** Abre el frontend y haz clic en **Lanzar Dashboard Demo**: todos los empleados, áreas, marcaciones y descargas CSV que hagas persisten en tu navegador.

---

## Arquitectura y Flujo Diario

### Flujo de Datos (Arquitectura en Capas)

```mermaid
flowchart LR
    UI["Frontend (React 18 + GSAP + Tailwind v4)"] -->|Axios + Bearer JWT| API["FastAPI Routers (/api/v1)"]
    API -->|Depends: verify_token / admin| SVC["Service Layer (User, Attendance, Report)"]
    SVC -->|Base64 -> Vector 4096D| IA["FaceLogic (DeepFace + OpenCV)"]
    SVC --> REPO["Repository Layer (Multi-Tenant)"]
    REPO --> DB[("PostgreSQL / Supabase + Alembic")]
```

### Máquina de Estados de Asistencia Diaria

```mermaid
flowchart TD
    A["Captura de Cámara (Base64)"] --> B{"¿Rostro reconocido? (confidence >= threshold)"}
    B -- No --> C["No reconocido"]
    B -- Sí --> D{"¿Tiene CHECK_IN hoy (zona horaria empresa)?"}
    D -- No --> E["Registra CHECK_IN · Calcula ON_TIME o LATE (+min)"]
    D -- Sí --> F{"¿Pasó el margen anti-rebote?"}
    F -- No --> G["Evita doble marcación accidental"]
    F -- Sí --> H{"¿Ya tiene CHECK_OUT hoy?"}
    H -- No --> I["Registra CHECK_OUT · Calcula worked_hours"]
    H -- Sí --> J["Jornada diaria completada"]
```

<details>
<summary><strong>Ver estructura completa del monorepo</strong></summary>

```text
Detector-Facial/
├── backend/
│   ├── alembic/                 # Migraciones versionadas de BD (Alembic)
│   ├── app/
│   │   ├── api/v1/endpoints/    # auth.py, face.py, department.py, settings.py, reports.py
│   │   ├── core/                # config.py, database.py, auth.py
│   │   ├── models/              # User, Attendance, Department, SystemSettings
│   │   ├── repositories/        # UserRepository, AttendanceRepository, DepartmentRepository
│   │   ├── schemas/             # Validaciones Pydantic v2
│   │   ├── services/            # FaceLogic, UserService, AttendanceService, ReportService
│   │   └── main.py              # App FastAPI + CORS parametrizado
│   ├── tests/                   # Suite pytest
│   ├── alembic.ini
│   ├── Dockerfile
│   └── requirements.txt
├── docs/
│   └── assets/atempo-hero.svg   # Banner SVG animado del repositorio
└── frontend/
    ├── public/favicon.svg       # Isotipo geométrico de Atempo
    ├── src/
    │   ├── components/          # EnhancedLandingPage, AuthView, EnhancedDashboard, ScannerView, StaffManagement, DepartmentManagement, SettingsPanel, AtempoLogo
    │   ├── contexts/            # AuthContext, OrgContext, ThemeProvider
    │   ├── mocks/               # index.ts + demoStore.ts (persistencia localStorage)
    │   ├── services/            # api.ts (Axios) y auth.ts
    │   └── styles/globals.css   # Sistema de diseño Stone + Terracota (Light/Dark + WCAG AA)
    └── vite.config.ts
```

</details>

---

## Instalación Rápida

### Prerrequisitos
* **Python 3.10+** · **Node.js 20+** · Proyecto en [Supabase](https://supabase.com/) (PostgreSQL + Auth) · Cámara web.

<details open>
<summary><strong>1. Variables de entorno (Backend y Frontend)</strong></summary>

Crea `backend/.env` (ver `backend/.env.example`):
```env
DATABASE_URL=postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres
SUPABASE_URL=https://[PROJECT_REF].supabase.co
SUPABASE_SERVICE_KEY=tu_service_role_key
ENVIRONMENT=development
ALLOW_INSECURE_DEV_AUTH=false
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173
LOG_LEVEL=INFO
```

Crea `frontend/.env` (ver `frontend/.env.example`):
```env
VITE_API_BASE_URL=http://localhost:8000
VITE_APP_NAME=Atempo Control
VITE_APP_VERSION=1.0.0
VITE_DEBUG=false
```

> [!IMPORTANT]
> En Supabase gratuito, usa la URI de **Session Pooler (puerto `5432`)** para compatibilidad IPv4 en redes domésticas. Nunca pongas `SUPABASE_SERVICE_KEY` en el frontend.

</details>

### 2. Ejecutar Backend (Puerto `8000`)

```bash
cd backend
python -m venv .venv

# Activar entorno virtual
# PowerShell: .\.venv\Scripts\Activate.ps1
# Git Bash:   source .venv/Scripts/activate
# Linux/Mac:  source .venv/bin/activate

python -m pip install --upgrade pip setuptools wheel
python -m pip install -r requirements.txt
alembic upgrade head
python -m uvicorn app.main:app --reload --port 8000
```

> Swagger interactivo disponible en **`http://localhost:8000/docs`**

### 3. Ejecutar Frontend (Puerto `3000`)

```bash
cd frontend
npm install
npm run dev
```

> Aplicación disponible en **`http://localhost:3000`**

---

## Endpoints de la API

<details open>
<summary><strong>Explorar rutas disponibles (/api/v1)</strong></summary>

| Módulo | Método | Ruta | Descripción |
| :--- | :---: | :--- | :--- |
| **Auth** | `POST` | `/api/v1/auth/signup` | Registra un administrador de organización |
| **Auth** | `POST` | `/api/v1/auth/signin` | Inicia sesión y devuelve JWT |
| **Auth** | `GET` | `/api/v1/auth/me` | Obtiene el perfil del usuario autenticado |
| **Biometría** | `POST` | `/api/v1/face/register` | Enrola un empleado con datos completos y vector facial *(Admin)* |
| **Biometría** | `POST` | `/api/v1/face/recognize` | Reconoce el rostro y registra `CHECK_IN` / `CHECK_OUT` |
| **Personal** | `GET` | `/api/v1/face/users` | Lista empleados de la organización con su departamento |
| **Personal** | `DELETE` | `/api/v1/face/users/{name}` | Elimina un empleado *(Admin)* |
| **Asistencia** | `GET` | `/api/v1/face/attendance` | Historial reciente de entradas, salidas y tardanzas |
| **Áreas** | `GET / POST / DELETE` | `/api/v1/departments/` | Gestión de departamentos por empresa |
| **Ajustes** | `GET / PUT` | `/api/v1/settings/` | Umbral biométrico, horario esperado, tolerancia y zona horaria |
| **Reportes** | `GET` | `/api/v1/reports/summary` | KPIs reales, serie semanal y distribución por departamento |
| **Reportes** | `GET` | `/api/v1/reports/export` | Descarga reporte **CSV** (`?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD`) |

</details>

---

## Privacidad y Seguridad

* **Cero exposición de secretos en cliente:** Toda la comunicación con Supabase Auth vive detrás del backend FastAPI.
* **Roles resueltos en servidor:** Los permisos administrativos (`get_current_admin_user`) se validan contra la base de datos local, nunca desde metadata editable por el cliente.
* **Protección contra abuso de payloads:** Validación de tamaño máximo en imágenes Base64 antes de decodificar en memoria y ocultamiento de detalles internos en respuestas HTTP.
* **Migraciones seguras:** Esquema versionado con **Alembic** (`upgrade` / `downgrade`) sin pérdida de datos. Ver [SECURITY.md](./SECURITY.md).

---

<div align="center">

Desarrollado por **Sebastian Perez Escobedo** · Licencia **MIT** ([LICENSE](./LICENSE))

</div>
