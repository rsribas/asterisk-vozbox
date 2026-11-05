# -----------------------------------------------------------------------------
# Build da API VozBox (Node.js + TypeScript)
# Usa Debian slim (evita segfaults conhecidos do npm em node:alpine no Docker Desktop)
# -----------------------------------------------------------------------------
FROM node:22-bookworm-slim AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src

RUN npm run build \
  && npm prune --omit=dev \
  && npm cache clean --force

# -----------------------------------------------------------------------------
# Runtime de produção
# -----------------------------------------------------------------------------
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV TZ=America/Sao_Paulo

# Copia artefatos já instalados/pruned do builder (evita segundo npm ci)
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist

# Pasta de documentos Markdown (volume Compose monta ./docs aqui)
RUN mkdir -p /app/docs && chown -R node:node /app/docs

EXPOSE 3000

USER node

CMD ["node", "dist/server.js"]
