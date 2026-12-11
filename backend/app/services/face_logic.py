import base64
import logging
from typing import List, Optional, Tuple
import cv2
import numpy as np
from deepface import DeepFace
from sqlalchemy.orm import Session
from app.core.config import settings
from app.models.settings import SystemSettings
from app.models.user import User

logger = logging.getLogger(__name__)


class FaceLogic:

    @staticmethod
    def decode_image(base64_string: str) -> Optional[np.ndarray]:
        """Decodifica una imagen en base64 a formato OpenCV (BGR) validando su tamaño máximo."""
        try:
            if not base64_string:
                return None

            if len(base64_string) > settings.MAX_IMAGE_BASE64_BYTES:
                logger.warning(
                    "Rejected oversized base64 image payload (%d bytes > %d max)",
                    len(base64_string),
                    settings.MAX_IMAGE_BASE64_BYTES,
                )
                return None

            if "," in base64_string:
                base64_string = base64_string.split(",", 1)[1]

            img_data = base64.b64decode(base64_string, validate=True)
            nparr = np.frombuffer(img_data, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            return img
        except Exception as exc:
            logger.warning("Error decoding base64 image: %s", exc)
            return None

    @staticmethod
    def extract_embedding(frame: np.ndarray) -> Optional[List[float]]:
        """Extrae el embedding facial usando DeepFace (VGG-Face)."""
        try:
            rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

            embedding = DeepFace.represent(
                rgb_frame,
                model_name="VGG-Face",
                enforce_detection=False,
                detector_backend="opencv",
            )

            if embedding and len(embedding) > 0:
                result = embedding[0]["embedding"]
                if len(result) == 4096:
                    return result
                logger.warning("Unexpected embedding length: %d", len(result))
            return None
        except Exception as exc:
            logger.exception("Error extracting facial embedding: %s", exc)
            return None

    @staticmethod
    def compare_embeddings(emb1: List[float], emb2: List[float]) -> float:
        """Calcula distancia coseno entre dos embeddings (0.0 = idénticos, 1.0 = sin similitud)."""
        a = np.array(emb1)
        b = np.array(emb2)

        if a.shape != b.shape:
            logger.warning("Embedding dimension mismatch: %s vs %s", a.shape, b.shape)
            return 1.0

        norm_a = np.linalg.norm(a)
        norm_b = np.linalg.norm(b)

        if norm_a == 0 or norm_b == 0:
            return 1.0

        return float(1.0 - np.dot(a, b) / (norm_a * norm_b))

    @staticmethod
    def recognize_face(
        db: Session,
        frame: np.ndarray,
        threshold: float = 0.6,
        owner_id: Optional[str] = None,
    ) -> Tuple[bool, Optional[str], float]:
        """
        Reconoce un rostro comparándolo con los usuarios del tenant en la BD.
        Compara `confidence = 1.0 - best_distance >= threshold` (mayor umbral = más estricto).
        Retorna: (reconocido, nombre, confianza)
        """
        system_threshold_setting = db.query(SystemSettings).filter(
            SystemSettings.key == "recognition_threshold",
            SystemSettings.owner_id == owner_id,
        ).first()

        if system_threshold_setting:
            try:
                parsed = float(system_threshold_setting.value)
                if 0.0 < parsed <= 1.0:
                    threshold = parsed
                else:
                    logger.warning("Invalid recognition_threshold %s, using default %.2f", parsed, threshold)
            except (ValueError, TypeError):
                logger.warning("Could not parse dynamic recognition_threshold, using default %.2f", threshold)

        target_embedding = FaceLogic.extract_embedding(frame)
        if not target_embedding:
            return False, None, 0.0

        query = db.query(User)
        if owner_id:
            query = query.filter(User.owner_id == owner_id)

        users = query.all()

        best_match_name = None
        best_distance = float("inf")

        for user in users:
            if not user.face_encoding:
                continue

            dist = FaceLogic.compare_embeddings(target_embedding, user.face_encoding)
            if dist < best_distance:
                best_distance = dist
                best_match_name = user.name

        if best_distance == float("inf"):
            return False, None, 0.0

        confidence = max(0.0, min(1.0, 1.0 - best_distance))
        if confidence >= threshold:
            return True, best_match_name, confidence

        return False, None, confidence
