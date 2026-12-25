FROM node:22.14-bookworm-slim AS builder

WORKDIR /app
ENV NODE_OPTIONS="--max-old-space-size=2048"

COPY package.json ./
RUN npm install --include=optional --legacy-peer-deps --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:22.14-bookworm-slim AS runner

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --include=optional --legacy-peer-deps --no-audit --no-fund \
  && npm install -g --no-audit --no-fund tsx

ENV NODE_ENV=production
ENV PORT=3000
ENV DATA_DIR=/app/data

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/server ./server
COPY --from=builder /app/src/data ./src/data
COPY --from=builder /app/src/types ./src/types
COPY --from=builder /app/src/assets ./src/assets
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh \
  && chmod +x /usr/local/bin/docker-entrypoint.sh \
  && mkdir -p /app/data \
  && chown -R node:node /app

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["tsx", "server.ts"]
