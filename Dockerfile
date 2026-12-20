FROM node:22-bookworm-slim

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

ENV NODE_ENV=production
ENV TZ=America/Sao_Paulo
ENV DATABASE_PATH=/data/avisos.db
ENV SCHEDULER_INTERVAL_MS=20000

VOLUME ["/data"]

CMD ["node", "dist/index.js"]
