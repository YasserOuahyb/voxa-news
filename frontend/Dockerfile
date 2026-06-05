# ─── Stage 1 : Build ──────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

WORKDIR /app

# Copier uniquement les fichiers de dépendances pour profiter du cache Docker
COPY package.json package-lock.json* ./
RUN npm install

# Copier les sources et compiler
COPY . .
RUN npm run build

# ─── Stage 2 : Serve ──────────────────────────────────────────────────────────
FROM nginx:1.27-alpine

# Copier le build Vite vers le répertoire Nginx
COPY --from=builder /app/dist /usr/share/nginx/html

# Copier la configuration Nginx (gestion du SPA React)
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
