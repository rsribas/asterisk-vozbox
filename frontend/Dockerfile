# -----------------------------------------------------------------------------
# Build estático do frontend VozBox (Vue 3 + Vite)
# -----------------------------------------------------------------------------
FROM node:22-bookworm-slim AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Embutidos no bundle no momento do build (Compose passa via --build-arg)
ARG VITE_API_URL=/api
ARG VITE_BASE=/
ENV VITE_API_URL=$VITE_API_URL \
    VITE_BASE=$VITE_BASE

RUN npm run build

# -----------------------------------------------------------------------------
# Runtime: Nginx serve SPA + proxy /api → backend
# -----------------------------------------------------------------------------
FROM nginx:1.27-alpine AS runner

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
