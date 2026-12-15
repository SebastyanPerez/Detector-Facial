# Usar una imagen base oficial de Python ligera
FROM python:3.11-slim

# Evitar que Python genere archivos bytecode y buffer de salida
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Instalar dependencias del sistema necesarias para OpenCV y DeepFace
# libgl1-mesa-glx y libglib2.0-0 son CRÍTICOS para arreglar el error "ImportError: libGL.so.1"
RUN apt-get update && apt-get install -y \
    libgl1 \
    libglib2.0-0 \
    libsm6 \
    libxext6 \
    libxrender1 \
    && rm -rf /var/lib/apt/lists/*

# Crear usuario sin privilegios con directorio home (requerido por cache ~/.deepface)
RUN useradd --uid 10001 --create-home --shell /bin/bash appuser

# Establecer directorio de trabajo
WORKDIR /app

# Copiar archivos de requerimientos e instalar dependencias de Python
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copiar el resto del código asignando propiedad al usuario no-root
COPY --chown=appuser:appuser . .

USER appuser

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD sh -c "python -c \"import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:' + os.environ.get('PORT', '8000') + '/')\"" || exit 1

# Comando para arrancar la aplicación
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
