<div align="center">

<img src="./frontend/public/favicon.svg" alt="Atempo Logo" width="76" height="76" />

# ATEMPO CONTROL

<a href="#instalación-rápida">
  <img src="https://readme-typing-svg.demolab.com?font=Plus+Jakarta+Sans&weight=700&size=22&duration=3200&pause=900&color=EA580C&center=true&vCenter=true&width=680&lines=Control+de+asistencia+facial+con+precisi%C3%B3n+diaria;Entradas%2C+salidas%2C+tardanzas+y+horas+trabajadas;Privacidad+biom%C3%A9trica+por+dise%C3%B1o+%C2%B7+Cero+fotos;Exportaci%C3%B3n+CSV+lista+para+n%C3%B3mina+en+1+clic" alt="Atempo Control Typing Banner" />
</a>

<p>
  <strong>Plataforma SaaS multi-tenant de asistencia biométrica para empresas y PyMEs.</strong><br/>
  Reconocimiento facial sin contacto desde cualquier cámara web, con arquitectura limpia y reportes en tiempo real.
</p>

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
  <a href="#características-clave">Características</a> ·
  <a href="#arquitectura-y-flujo-diario">Arquitectura</a> ·
  <a href="#instalación-rápida">Instalación</a> ·
  <a href="#endpoints-de-la-api">API REST</a> ·
  <a href="#privacidad-y-seguridad">Seguridad</a>
</p>

</div>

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
      <h3>Dashboard Real y Exportación CSV</h3>
      <p>Métricas en vivo de asistencia semanal, puntualidad del día, distribución por departamento y descarga CSV filtrada por fechas para nómina.</p>
    </td>
  </tr>
</table>

> [!TIP]
> **¿Quieres probarlo sin configurar base de datos?** Al abrir el frontend, entra en **Iniciar Sesión → Entrar en Modo Demo** para recorrer el dashboard, escáner, áreas y exportación CSV de forma 100% interactiva.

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
└── frontend/
    ├── public/favicon.svg       # Isotipo geométrico de Atempo
    ├── src/
    │   ├── components/          # EnhancedLandingPage, AuthView, EnhancedDashboard, ScannerView, StaffManagement, DepartmentManagement, SettingsPanel
    │   ├── contexts/            # AuthContext, OrgContext, ThemeProvider
    │   ├── mocks/               # Datos simulados para Modo Demo
    │   ├── services/            # api.ts (Axios) y auth.ts
    │   └── styles/globals.css   # Sistema de diseño Stone + Terracota (Light/Dark)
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
* **Protección contra abuso de payloads:** Validación de tamaño máximo en imágenes Base64 antes de decodificar en memoria y ocultamiento de stack traces internos en respuestas HTTP.
* **Migraciones seguras:** Esquema versionado con **Alembic** (`upgrade` / `downgrade`) sin pérdida de datos.

---

<div align="center">

Desarrollado por **Sebastian Perez Escobedo** · Licencia **MIT** ([LICENSE](./LICENSE))

</div>
