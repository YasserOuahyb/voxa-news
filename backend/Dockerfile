# Image slim Python 3.11 pour minimiser la taille
FROM python:3.11-slim

# Éviter la génération de fichiers .pyc et activer les logs non-bufferisés
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Installer les dépendances en premier (optimisation du cache Docker)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copier le code source
COPY . .

EXPOSE 8000

# Lancer uvicorn en production (0.0.0.0 pour écouter sur toutes les interfaces)
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
