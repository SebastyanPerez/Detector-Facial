from typing import Optional
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from app.models.user import User
from app.repositories.department_repository import DepartmentRepository
from app.repositories.user_repository import UserRepository
from app.services.face_logic import FaceLogic


class UserService:
    def __init__(self, db: Session):
        self.db = db
        self.user_repo = UserRepository(db)
        self.dept_repo = DepartmentRepository(db)

    def register_user(
        self,
        name: str,
        image_base64: str,
        owner_id: str,
        employee_id: Optional[str] = None,
        department_id: Optional[str] = None,
        role: Optional[str] = "Staff",
        email: Optional[str] = None,
        phone: Optional[str] = None,
    ):
        cleaned_name = name.strip() if isinstance(name, str) else ""
        if not cleaned_name:
            return {"success": False, "message": "El nombre del empleado es obligatorio"}

        # 1. Decodificar imagen
        frame = FaceLogic.decode_image(image_base64)
        if frame is None:
            return {"success": False, "message": "Error al decodificar la imagen"}

        # 2. Extraer embedding
        embedding = FaceLogic.extract_embedding(frame)
        if embedding is None:
            return {"success": False, "message": "No se detectó ningún rostro"}

        # 3. Verificar duplicados por nombre en el tenant
        existing = self.user_repo.get_by_name_and_owner(cleaned_name, owner_id)
        if existing:
            return {"success": False, "message": f"El usuario '{cleaned_name}' ya existe"}

        # 4. Validar departamento si fue enviado
        valid_dept_id = None
        if department_id:
            dept = self.dept_repo.get_by_id_and_company(department_id, owner_id)
            if not dept:
                return {"success": False, "message": "Departamento no válido para esta organización"}
            valid_dept_id = dept.id

        # 5. Validar email único dentro del tenant actual (evita colisión y enumeración cross-tenant)
        normalized_email = email.strip().lower() if isinstance(email, str) and email.strip() else None
        if normalized_email:
            email_exists = (
                self.db.query(User)
                .filter(User.email == normalized_email, User.owner_id == owner_id)
                .first()
            )
            if email_exists:
                return {
                    "success": False,
                    "message": "El correo electrónico ya está registrado en esta organización",
                }

        # 6. Crear nuevo empleado
        new_user = User(
            name=cleaned_name,
            employee_id=employee_id.strip() if employee_id else None,
            department_id=valid_dept_id,
            company_id=owner_id,
            role=role.strip() if role else "Staff",
            email=normalized_email,
            phone=phone.strip() if phone else None,
            face_encoding=embedding,
            owner_id=owner_id,
            status="active",
        )
        try:
            created = self.user_repo.create(new_user)
            return {"success": True, "user": created}
        except IntegrityError:
            self.db.rollback()
            return {
                "success": False,
                "message": "Ya existe un empleado con el mismo nombre o correo en esta organización",
            }

    def delete_user(self, identifier: str, owner_id: str):
        user = self.user_repo.get_by_id_and_owner(
            identifier, owner_id
        ) or self.user_repo.get_by_name_and_owner(identifier, owner_id)
        if not user:
            return {"success": False, "message": "Usuario no encontrado"}

        deleted_name = user.name or identifier
        self.user_repo.delete(user)
        return {"success": True, "message": f"Usuario '{deleted_name}' eliminado"}

    def delete_user_by_name(self, name: str, owner_id: str):
        return self.delete_user(name, owner_id)
