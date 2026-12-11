# Guía de Seguridad — Atempo Control

Esta guía documenta las prácticas de seguridad, privacidad biométrica y manejo de secretos de **Atempo Control**.

---

## Controles de Seguridad Implementados

* **Privacidad biométrica por diseño:** No se almacenan fotografías de empleados; únicamente se guardan vectores numéricos (`embeddings`) aislados por organización (`owner_id` / `company_id`).
* **Cero credenciales de Supabase en el frontend:** Toda la autenticación pasa por el backend FastAPI; el cliente web solo conoce `VITE_API_BASE_URL`.
* **Verificación JWT estricta y roles desde servidor:** El backend valida los tokens con Supabase Auth y resuelve los permisos administrativos (`get_current_admin_user`) desde la base de datos local, sin aceptar roles enviados desde el cliente en `/signup`.
* **Protección de payloads y CORS:** Límite máximo de tamaño en imágenes Base64 (`MAX_IMAGE_BASE64_BYTES`) antes de decodificar, ocultamiento de detalles internos (`str(e)`) en respuestas HTTP y `ALLOWED_ORIGINS` configurable por entorno.

---

## Archivos Sensibles que NUNCA Deben Subirse a Git

> [!CAUTION]
> Nunca hagas commit de archivos con credenciales reales, claves privadas ni bases de datos locales. Todos están cubiertos por `.gitignore`.

| Archivo / Carpeta | ¿Subir a Git? | Razón |
| :--- | :---: | :--- |
| `backend/.env`, `frontend/.env`, `frontend/.env.local` | No | Contienen credenciales reales de BD y Supabase |
| `*.key`, `*.pem`, `secrets.yaml`, `credentials.json` | No | Claves privadas y certificados |
| `app.db`, `*.sqlite`, `face_embeddings.pkl` | No | Bases de datos o datos biométricos locales |
| `node_modules/`, `.venv/`, `venv/`, `dist/`, `__pycache__/` | No | Dependencias y artefactos regenerables |
| `backend/.env.example`, `frontend/.env.example` | Sí | Plantillas de referencia sin datos reales |
| `backend/alembic/versions/*.py` | Sí | Migraciones de esquema sin datos sensibles |

---

## Variables de Entorno Reales

### Backend (`backend/.env`)
```env
DATABASE_URL=postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:5432/postgres
SUPABASE_URL=https://[PROJECT_REF].supabase.co
SUPABASE_SERVICE_KEY=tu_service_role_key_aqui

ENVIRONMENT=development
ALLOW_INSECURE_DEV_AUTH=false
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173
LOG_LEVEL=INFO
```

### Frontend (`frontend/.env`)
```env
VITE_API_BASE_URL=http://localhost:8000
VITE_APP_NAME=Atempo Control
VITE_APP_VERSION=1.0.0
VITE_DEBUG=false
```

> [!IMPORTANT]
> Mantén siempre `ALLOW_INSECURE_DEV_AUTH=false` en producción (y `ENVIRONMENT=production`). Nunca expongas `SUPABASE_SERVICE_KEY` en el frontend ni en repositorios públicos.

---

## Checklist Seguro Antes de Hacer Commit y Push

```bash
# 1. Confirmar que los archivos .env están ignorados
git check-ignore -v backend/.env frontend/.env

# 2. Agregar explícitamente solo los archivos que deseas commitear
git add <ruta/archivo1> <ruta/archivo2>

# 3. Revisar los cambios staged antes de confirmar
git diff --staged --stat

# 4. Crear el commit
git commit -m "feat: descripción clara del cambio"

# 5. Revisar los últimos commits antes de subir
git log --oneline -5
```

---

## Qué Hacer Si Expusiste una Credencial por Accidente

1. **Rota las credenciales inmediatamente** en Supabase (*Project Settings → API Keys* y *Database Password*).
2. Retira el archivo del índice de Git sin borrarlo de tu máquina:
   ```bash
   git rm --cached backend/.env
   git commit -m "chore(security): remover archivo .env del seguimiento de git"
   ```
3. Si el archivo ya fue subido a un repositorio remoto público, limpia el historial con `git filter-repo` o BFG Repo-Cleaner y fuerza la rotación de todas las claves comprometidas.
