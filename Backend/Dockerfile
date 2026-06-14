# backend/Dockerfile
FROM node:20-alpine AS base

LABEL maintainer="Your Team" \
      version="1.0" \
      description="Real-time Chat Application Backend"

WORKDIR /app

ENV NODE_ENV=production \
    NODE_OPTIONS="--enable-source-maps" \
    NPM_CONFIG_LOGLEVEL=warn

RUN apk add --no-cache dumb-init curl

FROM base AS dependencies
COPY package*.json ./
RUN npm ci --omit=dev && \
    npm cache clean --force

FROM base AS runtime
COPY --from=dependencies /app/node_modules ./node_modules
COPY --chown=appuser:appgroup . .

RUN addgroup -S appgroup && \
    adduser -S appuser -G appgroup && \
    chmod -R 755 /app

USER appuser

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:5000/health || exit 1

ENTRYPOINT ["/sbin/dumb-init", "--"]
CMD ["node", "--max-old-space-size=512", "src/index.js"]
