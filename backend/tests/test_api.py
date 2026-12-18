import base64
import csv
import io
import os
import struct
import sys
import zlib
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock, patch

import numpy as np
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

# Add backend directory to path so we can import 'app'
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core.auth import verify_token
from app.core.database import Base, get_db
from app.core.rate_limit import rate_limiter
from app.main import app
from app.models.attendance import Attendance
from app.services.face_logic import FaceLogic

# Valid 1x1 PNG in base64
VALID_1X1_PNG = (
    "data:image/png;base64,"
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
)

TENANT_A_ADMIN = {"sub": "tenant-a-uuid", "email": "admin@tenanta.com", "role": "admin"}
TENANT_B_ADMIN = {"sub": "tenant-b-uuid", "email": "admin@tenantb.com", "role": "admin"}
TENANT_A_STAFF = {"sub": "staff-a-uuid", "email": "staff@tenanta.com", "role": "user"}


def _make_embedding(seed: float = 0.5) -> list[float]:
    vec = [0.0] * 4096
    vec[0] = seed
    vec[1] = 1.0 - seed
    return vec


def _craft_png_header_base64(width: int, height: int) -> str:
    """Crafts a valid PNG header with arbitrary IHDR dimensions without allocating full image memory."""
    sig = b"\x89PNG\r\n\x1a\n"
    ihdr_data = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    ihdr_crc = zlib.crc32(b"IHDR" + ihdr_data) & 0xFFFFFFFF
    ihdr_chunk = struct.pack(">I", len(ihdr_data)) + b"IHDR" + ihdr_data + struct.pack(">I", ihdr_crc)
    iend_crc = zlib.crc32(b"IEND") & 0xFFFFFFFF
    iend_chunk = struct.pack(">I", 0) + b"IEND" + struct.pack(">I", iend_crc)
    return base64.b64encode(sig + ihdr_chunk + iend_chunk).decode("ascii")


@pytest.fixture()
def test_env(tmp_path):
    """Isolated SQLite database with FK enforcement + clean dependency & rate-limit state per test."""
    rate_limiter.reset()
    db_file = tmp_path / "test_appsec.db"
    test_engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(test_engine, "connect")
    def _enable_fk(dbapi_conn, _record):
        cur = dbapi_conn.cursor()
        cur.execute("PRAGMA foreign_keys=ON")
        cur.close()

    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    auth_context = {"user": TENANT_A_ADMIN}

    def _override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    def _override_verify_token():
        return auth_context["user"]

    app.dependency_overrides[get_db] = _override_get_db
    app.dependency_overrides[verify_token] = _override_verify_token

    with TestClient(app) as client:
        yield client, TestingSessionLocal, auth_context

    app.dependency_overrides.clear()
    rate_limiter.reset()
    test_engine.dispose()


def test_health_check_and_rbac_enforcement(test_env):
    """Verifica health check, rechazo sin JWT (401/403) y bloqueo RBAC para usuarios no-admin (403)."""
    client, _, auth_context = test_env

    res = client.get("/")
    assert res.status_code == 200
    assert res.json() == {"message": "Welcome to DetectorFacial API"}

    # Un usuario autenticado con rol 'user' no puede ejecutar acciones administrativas
    auth_context["user"] = TENANT_A_STAFF
    assert client.post("/api/v1/departments/", json={"name": "Operaciones"}).status_code == 403
    assert client.put("/api/v1/settings/", json={"late_tolerance_minutes": 15}).status_code == 403
    assert (
        client.post("/api/v1/face/register", json={"name": "Juan", "image": VALID_1X1_PNG}).status_code
        == 403
    )
    assert client.delete("/api/v1/face/users/Juan").status_code == 403

    # Sin override de verify_token ni header Authorization -> bloqueado
    del app.dependency_overrides[verify_token]
    unauth_res = client.get("/api/v1/face/users")
    assert unauth_res.status_code in (401, 403)


@patch.object(FaceLogic, "extract_embedding")
@patch.object(FaceLogic, "decode_image")
def test_tc01_daily_attendance_state_machine_and_concurrent_idempotency(
    mock_decode, mock_extract, test_env
):
    """TC-01: Dos escaneos concurrentes producen solo 1 CHECK_IN; luego valida anti-rebote y CHECK_OUT."""
    client, SessionLocal, _ = test_env
    mock_decode.return_value = np.zeros((64, 64, 3), dtype=np.uint8)
    mock_extract.return_value = _make_embedding(0.75)

    reg = client.post(
        "/api/v1/face/register",
        json={"name": "Ana Torres", "employee_id": "EMP-01", "image": VALID_1X1_PNG},
    )
    assert reg.status_code == 200
    user_id = reg.json()["id"]

    # Disparar 2 peticiones simultáneas a /recognize
    def _scan_once():
        with TestClient(app) as local_client:
            return local_client.post("/api/v1/face/recognize", json={"image": VALID_1X1_PNG})

    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(_scan_once), pool.submit(_scan_once)]
        responses = [f.result() for f in futures]

    assert all(r.status_code == 200 for r in responses)
    assert all(r.json()["recognized"] is True for r in responses)

    with SessionLocal() as db:
        logs = db.query(Attendance).filter(Attendance.user_id == user_id).all()
        check_ins = [l for l in logs if l.event_type == "CHECK_IN"]
        assert len(check_ins) == 1

        # Retroceder el timestamp 2 horas para probar CHECK_OUT tras superar anti-rebote
        check_ins[0].timestamp = datetime.now(timezone.utc) - timedelta(hours=2)
        db.commit()

    out_res = client.post("/api/v1/face/recognize", json={"image": VALID_1X1_PNG})
    assert out_res.status_code == 200
    out_data = out_res.json()
    assert out_data["event_type"] == "CHECK_OUT"
    assert out_data["worked_hours"] is not None and out_data["worked_hours"] >= 1.9

    # Un escaneo adicional el mismo día reporta jornada completada sin crear tercer registro
    done_res = client.post("/api/v1/face/recognize", json={"image": VALID_1X1_PNG})
    assert done_res.status_code == 200
    assert "completada" in done_res.json()["message"].lower()

    with SessionLocal() as db:
        total_logs = db.query(Attendance).filter(Attendance.user_id == user_id).count()
        assert total_logs == 2


@patch.object(FaceLogic, "extract_embedding")
@patch.object(FaceLogic, "decode_image")
def test_tc02_csv_formula_injection_sanitization(mock_decode, mock_extract, test_env):
    """TC-02: Verifica que nombres/IDs/departamentos con prefijos '=', '+', '-', '@' se neutralicen con comilla simple."""
    client, _, _ = test_env
    mock_decode.return_value = np.zeros((64, 64, 3), dtype=np.uint8)
    mock_extract.return_value = _make_embedding(0.33)

    dept = client.post("/api/v1/departments/", json={"name": "@Operaciones"}).json()
    reg = client.post(
        "/api/v1/face/register",
        json={
            "name": "=1+1",
            "employee_id": "+EMP-99",
            "department_id": dept["id"],
            "image": VALID_1X1_PNG,
        },
    )
    assert reg.status_code == 200

    scan = client.post("/api/v1/face/recognize", json={"image": VALID_1X1_PNG})
    assert scan.status_code == 200

    csv_res = client.get("/api/v1/reports/export")
    assert csv_res.status_code == 200
    content = csv_res.text.lstrip("\ufeff")
    rows = list(csv.reader(io.StringIO(content)))
    assert len(rows) == 2  # cabecera + 1 marcación
    data_row = rows[1]
    assert data_row[2] == "'=1+1"
    assert data_row[3] == "'+EMP-99"
    assert data_row[4] == "'@Operaciones"


@patch.object(FaceLogic, "extract_embedding")
@patch.object(FaceLogic, "decode_image")
def test_tc03_settings_strict_validation_and_fuzzing(mock_decode, mock_extract, test_env):
    """TC-03: Payloads malformados, nulos, negativos o claves extra devuelven 422 sin romper /recognize."""
    client, _, _ = test_env
    mock_decode.return_value = np.zeros((64, 64, 3), dtype=np.uint8)
    mock_extract.return_value = _make_embedding(0.42)

    invalid_payloads = [
        {"late_tolerance_minutes": "abc"},
        {"late_tolerance_minutes": None},
        {"late_tolerance_minutes": True},
        {"min_checkout_interval_minutes": -15},
        {"min_checkout_interval_minutes": 0},
        {"recognition_threshold": 1.8},
        {"recognition_threshold": 0.1},
        {"expected_check_in_time": "25:99"},
        {"timezone": "Invalid/Timezone_X"},
        {"unexpected_arbitrary_key": "payload"},
    ]

    for bad_payload in invalid_payloads:
        res = client.put("/api/v1/settings/", json=bad_payload)
        assert res.status_code == 422, f"Expected 422 for {bad_payload}, got {res.status_code}"

    assert client.put("/api/v1/settings/unknown_key", json={"value": 123}).status_code == 422
    assert client.post("/api/v1/departments/", json={"name": "   "}).status_code == 422

    valid_res = client.put(
        "/api/v1/settings/",
        json={"late_tolerance_minutes": 15, "expected_check_in_time": "08:30"},
    )
    assert valid_res.status_code == 200
    assert valid_res.json()["late_tolerance_minutes"] == 15

    # /recognize sigue operativo sin errores 500
    client.post("/api/v1/face/register", json={"name": "Carlos Ruiz", "image": VALID_1X1_PNG})
    rec = client.post("/api/v1/face/recognize", json={"image": VALID_1X1_PNG})
    assert rec.status_code == 200
    assert rec.json()["recognized"] is True


@patch.object(FaceLogic, "extract_embedding")
@patch.object(FaceLogic, "decode_image")
def test_tc04_delete_employee_with_attendance_cascades_cleanly(mock_decode, mock_extract, test_env):
    """TC-04: Eliminar por UUID un empleado con historial de asistencia limpia en cascada sin Error 500."""
    client, SessionLocal, _ = test_env
    mock_decode.return_value = np.zeros((64, 64, 3), dtype=np.uint8)
    mock_extract.return_value = _make_embedding(0.61)

    reg = client.post("/api/v1/face/register", json={"name": "Lucia Gomez", "image": VALID_1X1_PNG})
    assert reg.status_code == 200
    user_id = reg.json()["id"]

    scan = client.post("/api/v1/face/recognize", json={"image": VALID_1X1_PNG})
    assert scan.status_code == 200

    del_res = client.delete(f"/api/v1/face/users/{user_id}")
    assert del_res.status_code == 200

    with SessionLocal() as db:
        remaining = db.query(Attendance).filter(Attendance.user_id == user_id).count()
        assert remaining == 0

    summary = client.get("/api/v1/reports/summary")
    assert summary.status_code == 200
    assert summary.json()["total_employees"] == 0


def test_tc05_biometric_rejects_no_face_and_decompression_bomb_header(test_env):
    """TC-05: Rechaza frames sin rostro real (ValueError en DeepFace) e imágenes con dimensiones > 2048px."""
    client, _, _ = test_env

    # 1. PNG con cabecera IHDR de 8000x8000 px (< 200 bytes en Base64) -> rechazado en O(1)
    giant_png_b64 = _craft_png_header_base64(8000, 8000)
    assert FaceLogic.decode_image(giant_png_b64) is None

    res_bomb = client.post(
        "/api/v1/face/register",
        json={"name": "Bomb Test", "image": giant_png_b64},
    )
    assert res_bomb.status_code == 400

    # 2. Cuando DeepFace no detecta un rostro humano con enforce_detection=True, lanza ValueError
    blank_frame = np.zeros((120, 120, 3), dtype=np.uint8)
    with patch("app.services.face_logic.DeepFace.represent", side_effect=ValueError("Face could not be detected")):
        assert FaceLogic.extract_embedding(blank_frame) is None


@patch.object(FaceLogic, "extract_embedding")
@patch.object(FaceLogic, "decode_image")
def test_tc06_multitenant_isolation_and_scoped_email_uniqueness(
    mock_decode, mock_extract, test_env
):
    """TC-06: Aislamiento entre Tenant A y Tenant B (IDOR bloqueado y email permitido en organizaciones distintas)."""
    client, _, auth_context = test_env
    mock_decode.return_value = np.zeros((64, 64, 3), dtype=np.uint8)
    mock_extract.return_value = _make_embedding(0.88)

    # Tenant A crea departamento y registra empleado con email compartido
    auth_context["user"] = TENANT_A_ADMIN
    dept_a = client.post("/api/v1/departments/", json={"name": "Ingenieria"}).json()
    reg_a = client.post(
        "/api/v1/face/register",
        json={
            "name": "Consultor Externo",
            "email": "consultor@externo.com",
            "department_id": dept_a["id"],
            "image": VALID_1X1_PNG,
        },
    )
    assert reg_a.status_code == 200

    # Duplicar el mismo email dentro del MISMO Tenant A es rechazado
    dup_same_tenant = client.post(
        "/api/v1/face/register",
        json={
            "name": "Otro Nombre",
            "email": "consultor@externo.com",
            "image": VALID_1X1_PNG,
        },
    )
    assert dup_same_tenant.status_code == 400

    # Cambiar a Tenant B
    auth_context["user"] = TENANT_B_ADMIN

    # Tenant B NO puede ver usuarios de Tenant A ni borrar el departamento de Tenant A
    assert client.get("/api/v1/face/users").json() == []
    assert client.delete(f"/api/v1/departments/{dept_a['id']}").status_code == 404

    # Tenant B NO puede asignar el department_id perteneciente a Tenant A
    cross_dept = client.post(
        "/api/v1/face/register",
        json={
            "name": "Empleado B",
            "department_id": dept_a["id"],
            "image": VALID_1X1_PNG,
        },
    )
    assert cross_dept.status_code == 400

    # Tenant B SÍ puede registrar un empleado con el mismo email sin colisión ni enumeración cross-tenant
    reg_b = client.post(
        "/api/v1/face/register",
        json={
            "name": "Consultor Externo",
            "email": "consultor@externo.com",
            "image": VALID_1X1_PNG,
        },
    )
    assert reg_b.status_code == 200


def test_tc07_stateless_auth_client_signout_revocation_and_rate_limit(test_env):
    """TC-07: /signin usa cliente efímero sin mutar el singleton, /signout revoca el JWT y el rate limit devuelve 429."""
    client, _, _ = test_env

    ephemeral_client = MagicMock()
    ephemeral_client.auth.sign_in_with_password.return_value = SimpleNamespace(
        user=SimpleNamespace(id="u-1", email="admin@tenanta.com", app_metadata={"role": "admin"}),
        session=SimpleNamespace(access_token="jwt-token-123"),
    )
    admin_singleton = MagicMock()

    with (
        patch("app.api.v1.endpoints.auth.create_stateless_auth_client", return_value=ephemeral_client) as mock_stateless,
        patch("app.api.v1.endpoints.auth.get_supabase_client", return_value=admin_singleton),
        patch("app.api.v1.endpoints.auth.settings.SUPABASE_URL", "https://example.supabase.co"),
        patch("app.api.v1.endpoints.auth.settings.SUPABASE_SERVICE_KEY", "service-key"),
    ):
        login_res = client.post(
            "/api/v1/auth/signin",
            json={"email": "admin@tenanta.com", "password": "Password123!"},
        )
        assert login_res.status_code == 200
        mock_stateless.assert_called_once()
        admin_singleton.auth.sign_in_with_password.assert_not_called()

        logout_res = client.post(
            "/api/v1/auth/signout",
            headers={"Authorization": "Bearer jwt-token-123"},
        )
        assert logout_res.status_code == 200
        admin_singleton.auth.admin.sign_out.assert_called_once_with("jwt-token-123")

        # Verificar que al superar 10 intentos por minuto en /signin responde HTTP 429
        statuses = []
        for _ in range(11):
            r = client.post(
                "/api/v1/auth/signin",
                json={"email": "admin@tenanta.com", "password": "Password123!"},
            )
            statuses.append(r.status_code)
        assert 429 in statuses


@patch.object(FaceLogic, "extract_embedding")
@patch.object(FaceLogic, "decode_image")
def test_manual_attendance_and_justified_absence(mock_decode, mock_extract, test_env):
    """Bloque 1: Fichada manual calcula horas/puntualidad, justifica ausencias y valida permisos."""
    client, _, auth_context = test_env
    mock_decode.return_value = np.zeros((64, 64, 3), dtype=np.uint8)
    mock_extract.return_value = _make_embedding(0.55)

    reg = client.post(
        "/api/v1/face/register",
        json={"name": "Elena Vega", "image": VALID_1X1_PNG},
    )
    assert reg.status_code == 200
    user_id = reg.json()["id"]

    # 1. Usuario sin rol admin no puede registrar fichadas manuales
    auth_context["user"] = TENANT_A_STAFF
    forbidden = client.post(
        "/api/v1/face/attendance/manual",
        json={
            "user_id": user_id,
            "date": "2026-12-10",
            "entry_type": "CHECK_IN_OUT",
            "check_in_time": "08:55",
            "check_out_time": "17:55",
            "reason": "Olvido de marcacion",
        },
    )
    assert forbidden.status_code == 403

    # 2. Admin registra entrada + salida manual -> calcula puntualidad y 9.00 h trabajadas
    auth_context["user"] = TENANT_A_ADMIN
    manual_res = client.post(
        "/api/v1/face/attendance/manual",
        json={
            "user_id": user_id,
            "date": "2026-12-10",
            "entry_type": "CHECK_IN_OUT",
            "check_in_time": "08:55",
            "check_out_time": "17:55",
            "reason": "Regularizacion por corte de red",
        },
    )
    assert manual_res.status_code == 200
    records = manual_res.json()
    assert len(records) == 2
    assert records[0]["event_type"] == "CHECK_IN"
    assert records[0]["punctuality_status"] == "ON_TIME"
    assert records[0]["is_manual"] is True
    assert records[1]["event_type"] == "CHECK_OUT"
    assert records[1]["worked_hours"] == 9.0
    assert records[1]["reason"] == "Regularizacion por corte de red"

    # 3. Justificar ausencia en otro dia
    abs_res = client.post(
        "/api/v1/face/attendance/manual",
        json={
            "user_id": user_id,
            "date": "2026-12-11",
            "entry_type": "JUSTIFIED_ABSENCE",
            "reason": "Descanso medico presentado",
        },
    )
    assert abs_res.status_code == 200
    assert abs_res.json()[0]["event_type"] == "JUSTIFIED_ABSENCE"
    assert abs_res.json()[0]["status"] == "justified_absence"

    # 4. Validaciones: motivo corto (422), salida <= entrada (400/422), empleado de otro tenant (404)
    assert (
        client.post(
            "/api/v1/face/attendance/manual",
            json={
                "user_id": user_id,
                "date": "2026-12-12",
                "entry_type": "CHECK_IN_OUT",
                "check_in_time": "18:00",
                "check_out_time": "09:00",
                "reason": "Prueba invalida",
            },
        ).status_code
        == 422
    )
    auth_context["user"] = TENANT_B_ADMIN
    assert (
        client.post(
            "/api/v1/face/attendance/manual",
            json={
                "user_id": user_id,
                "date": "2026-12-12",
                "entry_type": "JUSTIFIED_ABSENCE",
                "reason": "Intento cross-tenant",
            },
        ).status_code
        == 404
    )


@patch.object(FaceLogic, "extract_embedding")
@patch.object(FaceLogic, "decode_image")
def test_early_exit_and_incomplete_days_detection(mock_decode, mock_extract, test_env):
    """Bloque 2: Detecta salida anticipada frente a expected_check_out_time y cuenta dias sin salida."""
    client, SessionLocal, _ = test_env
    mock_decode.return_value = np.zeros((64, 64, 3), dtype=np.uint8)
    mock_extract.return_value = _make_embedding(0.67)

    assert (
        client.put("/api/v1/settings/", json={"expected_check_out_time": "99:99"}).status_code
        == 422
    )
    assert (
        client.put("/api/v1/settings/", json={"expected_check_out_time": "18:00"}).status_code
        == 200
    )

    reg = client.post("/api/v1/face/register", json={"name": "Mario Soto", "image": VALID_1X1_PNG})
    assert reg.status_code == 200
    user_id = reg.json()["id"]

    from zoneinfo import ZoneInfo

    lima_now = datetime.now(ZoneInfo("America/Lima"))
    # Marcacion manual de ayer (hora Lima) sin salida -> debe contar como 1 dia incompleto en summary
    yesterday = (lima_now - timedelta(days=1)).date().isoformat()
    in_only = client.post(
        "/api/v1/face/attendance/manual",
        json={
            "user_id": user_id,
            "date": yesterday,
            "entry_type": "CHECK_IN_OUT",
            "check_in_time": "08:50",
            "reason": "Entrada sin salida registrada",
        },
    )
    assert in_only.status_code == 200

    summary_before = client.get("/api/v1/reports/summary").json()
    assert summary_before["incomplete_days_count"] == 1

    # Registrar salida anticipada hoy (hora Lima: 16:00 < 18:00)
    today = lima_now.date().isoformat()
    early = client.post(
        "/api/v1/face/attendance/manual",
        json={
            "user_id": user_id,
            "date": today,
            "entry_type": "CHECK_IN_OUT",
            "check_in_time": "09:00",
            "check_out_time": "16:00",
            "reason": "Permiso por cita medica",
        },
    )
    assert early.status_code == 200
    assert early.json()[1]["punctuality_status"] == "EARLY_EXIT"

    summary_after = client.get("/api/v1/reports/summary").json()
    assert summary_after["early_exits_today"] == 1


@patch.object(FaceLogic, "extract_embedding")
@patch.object(FaceLogic, "decode_image")
def test_monthly_report_and_xlsx_pdf_exports(mock_decode, mock_extract, test_env):
    """Bloque 3: Consolida horas/tardanzas/presentismo mensual y genera archivos XLSX y PDF validos."""
    client, _, _ = test_env
    mock_decode.return_value = np.zeros((64, 64, 3), dtype=np.uint8)
    mock_extract.return_value = _make_embedding(0.71)

    reg = client.post(
        "/api/v1/face/register",
        json={"name": "=Rosa Diaz", "employee_id": "EMP-10", "image": VALID_1X1_PNG},
    )
    assert reg.status_code == 200
    user_id = reg.json()["id"]

    now_dt = datetime.now(timezone.utc)
    day_str = now_dt.strftime("%Y-%m-01")
    manual = client.post(
        "/api/v1/face/attendance/manual",
        json={
            "user_id": user_id,
            "date": day_str,
            "entry_type": "CHECK_IN_OUT",
            "check_in_time": "09:25",
            "check_out_time": "17:25",
            "reason": "Jornada mensual de prueba",
        },
    )
    assert manual.status_code == 200

    monthly = client.get(
        f"/api/v1/reports/monthly?year={now_dt.year}&month={now_dt.month}&user_id={user_id}"
    )
    assert monthly.status_code == 200
    data = monthly.json()
    assert len(data["employees"]) == 1
    emp = data["employees"][0]
    assert emp["days_worked"] == 1
    assert emp["total_hours"] == 8.0
    assert emp["late_count"] == 1
    assert emp["early_exit_count"] == 1

    xlsx_res = client.get(
        f"/api/v1/reports/export/xlsx?year={now_dt.year}&month={now_dt.month}"
    )
    assert xlsx_res.status_code == 200
    assert xlsx_res.content[:2] == b"PK"  # ZIP/XLSX magic header

    pdf_res = client.get(
        f"/api/v1/reports/export/pdf?year={now_dt.year}&month={now_dt.month}"
    )
    assert pdf_res.status_code == 200
    assert pdf_res.content[:5] == b"%PDF-"


@patch.object(FaceLogic, "extract_embedding")
@patch.object(FaceLogic, "decode_image")
def test_backup_pin_registration_uniqueness_and_attendance(mock_decode, mock_extract, test_env):
    """Bloque 4: Hashea PIN con sal, rechaza PIN duplicado/invalido y marca asistencia por PIN."""
    client, _, _ = test_env
    mock_decode.return_value = np.zeros((64, 64, 3), dtype=np.uint8)
    mock_extract.return_value = _make_embedding(0.83)

    # Formato invalido (menos de 4 digitos o letras) -> 422
    assert (
        client.post(
            "/api/v1/face/register",
            json={"name": "Pedro", "pin": "12a", "image": VALID_1X1_PNG},
        ).status_code
        == 422
    )

    reg = client.post(
        "/api/v1/face/register",
        json={"name": "Pedro Perez", "pin": "4821", "image": VALID_1X1_PNG},
    )
    assert reg.status_code == 200
    user_data = reg.json()
    assert user_data["has_pin"] is True
    assert "pin_hash" not in user_data

    # Mismo PIN en la misma organizacion debe rechazarse
    dup_pin = client.post(
        "/api/v1/face/register",
        json={"name": "Otro Usuario", "pin": "4821", "image": VALID_1X1_PNG},
    )
    assert dup_pin.status_code == 400

    # Marcacion con PIN correcto -> CHECK_IN
    pin_ok = client.post("/api/v1/face/recognize-pin", json={"pin": "4821"})
    assert pin_ok.status_code == 200
    assert pin_ok.json()["recognized"] is True
    assert pin_ok.json()["name"] == "Pedro Perez"
    assert pin_ok.json()["event_type"] == "CHECK_IN"

    # Marcacion con PIN incorrecto -> recognized=False
    pin_bad = client.post("/api/v1/face/recognize-pin", json={"pin": "9999"})
    assert pin_bad.status_code == 200
    assert pin_bad.json()["recognized"] is False

    # Actualizar PIN y verificar que el anterior ya no funciona
    upd = client.put(f"/api/v1/face/users/{user_data['id']}/pin", json={"pin": "7711"})
    assert upd.status_code == 200
    assert client.post("/api/v1/face/recognize-pin", json={"pin": "4821"}).json()["recognized"] is False
    assert client.post("/api/v1/face/recognize-pin", json={"pin": "7711"}).json()["recognized"] is True
