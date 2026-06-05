# Voxa News — Guide de déploiement Docker

## Architecture Docker

Voxa News est décomposé en **3 conteneurs** interconnectés via un réseau Docker interne (`voxa_network`) :

```
                  ┌─────────────────────────────────────────────┐
  Navigateur      │            Réseau Docker : voxa_network      │
  utilisateur     │                                              │
       │          │  ┌─────────────────┐                        │
       │─── :80 ──►  │  voxa_frontend  │  nginx:1.27-alpine     │
       │          │  │  (React + Vite) │                        │
       │          │  └─────────────────┘                        │
       │          │                                              │
       │─── :8000 ►  ┌─────────────────┐                        │
                  │  │  voxa_backend   │  python:3.11-slim      │
                  │  │  (FastAPI)      │──────────────────┐     │
                  │  └─────────────────┘                  │     │
                  │                                       ▼     │
                  │                          ┌─────────────────┐│
                  │                          │  voxa_mongodb   ││
                  │                          │  (MongoDB 7)    ││
                  │                          └─────────────────┘│
                  └─────────────────────────────────────────────┘
```

---

## Rôle de chaque conteneur

| Conteneur         | Image de base        | Rôle                                                       |
|-------------------|----------------------|------------------------------------------------------------|
| `voxa_frontend`   | `nginx:1.27-alpine`  | Sert l'application React compilée (SPA)                    |
| `voxa_backend`    | `python:3.11-slim`   | API REST FastAPI + authentification JWT + chatbot Groq AI  |
| `voxa_mongodb`    | `mongo:7`            | Base de données NoSQL persistante                          |

### voxa_frontend
- Le code React est compilé par Vite dans un premier stage (`node:20-alpine`).
- Les fichiers statiques générés (`dist/`) sont ensuite copiés dans Nginx.
- Nginx gère le routage SPA : toutes les routes inconnues renvoient `index.html`.

### voxa_backend
- Lance l'API FastAPI via `uvicorn` sur le port 8000.
- Se connecte à MongoDB via le nom DNS interne `mongodb` (résolution automatique Docker).
- Toutes les variables sensibles (JWT, Groq, SMTP) sont injectées via le fichier `.env`.

### voxa_mongodb
- Données persistées dans le volume Docker `mongodb_data`.
- Accessible uniquement depuis le réseau interne Docker (non exposé à l'hôte).
- Un healthcheck vérifie la disponibilité avant de démarrer le backend.

---

## Ports utilisés

| Port hôte | Port conteneur | Service         | Accessible depuis    |
|-----------|----------------|-----------------|----------------------|
| `80`      | `80`           | voxa_frontend   | Navigateur           |
| `8000`    | `8000`         | voxa_backend    | Navigateur + frontend|
| *(aucun)* | `27017`        | voxa_mongodb    | Réseau interne seul  |

> MongoDB n'est volontairement pas exposé sur l'hôte pour des raisons de sécurité.

---

## Étapes de déploiement

### 1. Prérequis

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installé et en cours d'exécution
- Git (pour cloner le projet)

### 2. Configurer les variables d'environnement

```bash
# Copier le fichier d'exemple
cp .env.example .env

# Éditer .env avec vos valeurs réelles
notepad .env   # Windows
```

Variables **obligatoires** à remplir :

| Variable        | Description                                              |
|-----------------|----------------------------------------------------------|
| `SECRET_KEY`    | Clé secrète JWT (générer avec `openssl rand -hex 32`)    |
| `GROQ_API_KEY`  | Clé API Groq (gratuite sur [console.groq.com](https://console.groq.com)) |
| `SMTP_USER`     | Adresse Gmail pour l'envoi des emails de vérification    |
| `SMTP_PASSWORD` | Mot de passe d'application Gmail (pas le mot de passe principal) |

### 3. Construire les images Docker

```bash
# Construire toutes les images depuis la racine du projet
docker compose build

# Ou construire un service spécifique
docker compose build backend
docker compose build frontend
```

### 4. Lancer l'application

```bash
# Démarrer tous les services en arrière-plan
docker compose up -d

# Ou en mode foreground (pour voir les logs en direct)
docker compose up
```

L'application est accessible sur :
- **Frontend** → http://localhost
- **API Backend** → http://localhost:8000
- **Documentation API** → http://localhost:8000/docs

### 5. Vérifier l'état des conteneurs

```bash
# Voir l'état des conteneurs
docker compose ps

# Voir les logs en temps réel
docker compose logs -f

# Logs d'un service spécifique
docker compose logs -f backend
```

### 6. Arrêter l'application

```bash
# Arrêter les conteneurs (les données MongoDB sont conservées)
docker compose down

# Arrêter ET supprimer les données MongoDB (attention : irréversible)
docker compose down -v
```

---

## Commandes utiles

```bash
# Reconstruire et relancer après modification du code
docker compose up -d --build

# Accéder au shell d'un conteneur
docker compose exec backend bash
docker compose exec mongodb mongosh

# Afficher les images créées
docker images | grep voxa

# Supprimer les images inutilisées (libérer de l'espace)
docker image prune -f
```

---

## Structure des fichiers Docker

```
Voxa_News/
├── docker-compose.yml          ← Orchestration des 3 services
├── .env.example                ← Modèle de variables d'environnement
├── .env                        ← Vos variables (à créer, non versionné)
│
├── backend/
│   ├── Dockerfile              ← Image Python 3.11-slim + FastAPI
│   └── .dockerignore           ← Exclut venv, __pycache__, .env
│
└── frontend/
    ├── Dockerfile              ← Build multi-stage Node→Nginx
    ├── nginx.conf              ← Config Nginx pour SPA React
    └── .dockerignore           ← Exclut node_modules, dist
```

---

## Optimisations appliquées

### Images légères
- **Frontend** : build multi-stage (Node.js uniquement pour compiler, Nginx alpine pour servir). L'image finale ne contient pas Node.js ni les `node_modules`.
- **Backend** : `python:3.11-slim` au lieu de l'image complète (~70 % plus légère).
- **MongoDB** : image officielle `mongo:7`, données persistées via volume nommé.

### Cache Docker efficace
- Les dépendances (`requirements.txt`, `package.json`) sont copiées et installées **avant** le code source. Cela évite de réinstaller les packages à chaque changement de code.

### Sécurité
- MongoDB n'est pas exposé à l'extérieur du réseau Docker.
- Les secrets sont injectés via variables d'environnement (jamais codés en dur).
- Les fichiers `.env` sont exclus du build Docker via `.dockerignore`.

### Résilience
- `restart: unless-stopped` sur tous les services pour redémarrage automatique.
- Healthcheck MongoDB avec condition `service_healthy` sur le backend : le backend ne démarre pas avant que MongoDB soit prêt.

---

## Avantages de Docker pour Voxa News

| Avantage              | Description                                                                 |
|-----------------------|-----------------------------------------------------------------------------|
| **Portabilité**       | Fonctionne identiquement sur Windows, macOS et Linux                        |
| **Isolation**         | Chaque service a son propre environnement, sans conflit de dépendances      |
| **Reproductibilité**  | Un seul `docker compose up` reconstruit l'environnement complet             |
| **Scalabilité**       | Chaque service peut être scalé indépendamment (`docker compose scale`)      |
| **Persistance**       | Les données MongoDB survivent aux redémarrages grâce aux volumes            |
| **Déploiement cloud** | Compatible avec AWS ECS, Google Cloud Run, DigitalOcean App Platform, etc.  |
