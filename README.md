# Atempo Control — Plataforma de Asistencia Biométrica

Sistema web **SaaS multi-tenant** de control de asistencia con reconocimiento facial diseñado para **empresas y PyMEs**. Automatiza el registro de entradas, salidas, puntualidad, tardanzas y horas trabajadas desde cualquier cámara web, con exportación directa a CSV para nómina.

![Estado](https://img.shields.io/badge/Estado-Activo-059669)
![Stack](https://img.shields.io/badge/Stack-React%2018%20%7C%20FastAPI%20%7C%20Supabase-EA580C)
![Licencia](https://img.shields.io/badge/Licencia-MIT-57534E)

---

## Características Principales

### Control Operativo y Asistencia Real
* **Marcación diaria inteligente (`CHECK_IN` / `CHECK_OUT`):** Detecta automáticamente si el empleado está marcando entrada o salida según su historial del día y la zona horaria configurada.
* **Cálculo automático de tardanzas y horas trabajadas:** Compara la hora de entrada contra el horario esperado y la tolerancia de la empresa (`ON_TIME` / `LATE` con minutos de tardanza), e incluye margen anti-rebote para evitar marcaciones duplicadas.
* **Gestión de personal y áreas:** Registro de empleados con ID interno, departamento, cargo, correo, teléfono y enrolamiento facial guiado.
* **Dashboard con métricas reales y exportación CSV:** Resumen en vivo de asistencia semanal, puntualidad del día, distribución por áreas y descarga de reportes CSV filtrados por rango de fechas.
* **Modo Demo interactivo:** Permite explorar el panel, escáner, áreas y exportación CSV sin necesidad de crear cuenta ni conectar base de datos.

### Seguridad y Privacidad Biométrica
* **Privacidad por diseño:** No se almacenan fotografías de rostros; únicamente se guardan embeddings numéricos (`VGG-Face`) aislados por organización (`owner_id` / `company_id`).
* **Autenticación y roles desde servidor:** Verificación de tokens JWT vía Supabase Auth en el backend, roles resueltos desde base de datos (`get_current_admin_user`) y cero credenciales de Supabase expuestas en el frontend.
* **Hardening de API:** Validación estricta con Pydantic v2, límite de tamaño en payloads Base64, CORS parametrizado por entorno (`ALLOWED_ORIGINS`) y migraciones versionadas con **Alembic**.

---

## Arquitectura del Proyecto

Monorepo dividido en `backend/` (arquitectura en capas `Endpoint -> Service -> Repository -> Model`) y `frontend/` (SPA React + TypeScript):

```text
Detector-Facial/
├── backend/
│   ├── alembic/                 # Migraciones versionadas de esquema (Alembic)
│   ├── app/
│   │   ├── api/v1/endpoints/    # Rutas HTTP: auth, face, department, settings, reports
│   │   ├── core/                # config.py (env/logging), database.py, auth.py (JWT/roles)
│   │   ├── models/              # Modelos SQLAlchemy: User, Attendance, Department, SystemSettings
│   │   ├── repositories/        # Acceso a datos aislado por tenant
│   │   ├── schemas/             # Contratos y validaciones Pydantic v2
│   │   ├── services/            # FaceLogic (DeepFace), UserService, AttendanceService, ReportService
│   │   └── main.py              # Punto de entrada FastAPI + CORS
│   ├── tests/                   # Pruebas backend (pytest)
│   ├── alembic.ini
│   ├── Dockerfile
│   └── requirements.txt         # Dependencias con versiones fijadas
├── frontend/
│   ├── public/favicon.svg       # Isotipo SVG de Atempo
│   ├── src/
│   │   ├── components/          # Landing (GSAP), AuthView, Dashboard, Scanner, Staff, Departments, Settings
│   │   ├── contexts/            # AuthContext, OrgContext, ThemeProvider
│   │   ├── mocks/               # Datos de muestra para Modo Demo
│   │   ├── services/            # Cliente HTTP unificado (Axios) y auth proxy
│   │   └── styles/globals.css   # Sistema de diseño Stone + Terracota (Light/Dark)
│   ├── package.json
│   └── vite.config.ts
└── docs/                        # Notas de arquitectura y planificación
```

---

## Stack Técnico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite 6, Tailwind CSS v4, Radix UI / shadcn, Recharts, Axios, GSAP + ScrollTrigger, Lucide Icons, Sonner |
| **Backend** | FastAPI, Uvicorn, SQLAlchemy 2, Alembic, Pydantic v2, PyJWT, Python `zoneinfo` |
| **Biometría / IA** | DeepFace (`VGG-Face`), OpenCV (`opencv-python-headless`), NumPy |
| **Base de Datos y Auth** | PostgreSQL (Supabase) / compatible con SQLite en desarrollo local, Supabase Auth |

---

## Guía de Instalación y Ejecución Local

### Requisitos previos
* **Python 3.10+**
* **Node.js 20+** y **npm**
* Proyecto en [Supabase](https://supabase.com/) (PostgreSQL + Auth) y cámara web.

### 1. Configurar variables de entorno

Crea `backend/.env` (guíate por `backend/.env.example`):

```env
# PostgreSQL (en Supabase se recomienda Session Pooler puerto 5432 para IPv4)
DATABASE_URL=postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres

# Supabase Auth (solo en backend, nunca en frontend)
SUPABASE_URL=https://[PROJECT_REF].supabase.co
SUPABASE_SERVICE_KEY=tu_service_role_key

# Entorno y seguridad
ENVIRONMENT=development
ALLOW_INSECURE_DEV_AUTH=false
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173
LOG_LEVEL=INFO
```

Crea `frontend/.env` (guíate por `frontend/.env.example`):

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_APP_NAME=Atempo Control
VITE_APP_VERSION=1.0.0
VITE_DEBUG=false
```

### 2. Levantar el Backend

```bash
cd backend

# Crear y activar entorno virtual
python -m venv .venv
# Windows (PowerShell): .\.venv\Scripts\Activate.ps1
# Windows (Git Bash):   source .venv/Scripts/activate
# Linux/macOS:          source .venv/bin/activate

# Actualizar pip e instalar dependencias
python -m pip install --upgrade pip setuptools wheel
python -m pip install -r requirements.txt

# Aplicar migraciones de base de datos
alembic upgrade head

# Iniciar servidor FastAPI
python -m uvicorn app.main:app --reload --port 8000
```

* API disponible en `http://localhost:8000`
* Documentación interactiva Swagger en `http://localhost:8000/docs`

### 3. Levantar el Frontend

```bash
cd frontend
npm install
npm run dev
```

* Aplicación disponible en `http://localhost:3000`

---

## Endpoints Principales de la API

### Autenticación (`/api/v1/auth`)
* `POST /signup` — Registra una nueva cuenta administradora de organización.
* `POST /signin` — Inicia sesión y retorna JWT de acceso.
* `POST /signout` — Cierra la sesión actual.
* `GET /me` — Retorna los datos del usuario autenticado.

### Personal y Reconocimiento Facial (`/api/v1/face`)
* `POST /register` *(Admin)* — Enrola un empleado con su vector facial y datos completos.
* `POST /recognize` — Reconoce el rostro y ejecuta la marcación diaria (`CHECK_IN` / `CHECK_OUT`, puntualidad y horas trabajadas).
* `GET /users` — Lista los empleados registrados de la organización.
* `DELETE /users/{name}` *(Admin)* — Elimina un empleado.
* `GET /attendance` — Lista los registros recientes de asistencia.

### Departamentos y Configuración (`/api/v1/departments`, `/api/v1/settings`)
* `GET / POST / DELETE /api/v1/departments/` — Gestión de áreas de la empresa.
* `GET / PUT /api/v1/settings/` — Parámetros de organización, umbral de confianza biométrica, hora de entrada esperada, tolerancia de tardanza, margen anti-rebote y zona horaria.

### Reportes y Nómina (`/api/v1/reports`)
* `GET /summary` — Métricas reales para el dashboard (KPIs, asistencia semanal, distribución por áreas y actividad reciente).
* `GET /export?start_date=YYYY-MM-DD&end_date=YYYY-MM-DD` — Descarga el historial de asistencia en formato **CSV**.

---

## Autor y Licencia

Desarrollado por **Sebastian Perez Escobedo**.
Distribuido bajo licencia **MIT** — ver [LICENSE](./LICENSE).
