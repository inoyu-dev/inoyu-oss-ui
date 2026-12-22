# syntax=docker/dockerfile:1
# Build from this directory:
#   docker build -t inoyu-oss-ui .

FROM node:24-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci || npm install
COPY . .
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3131
ENV INOYU_DATA_DIR=/data
RUN apk add --no-cache libc6-compat
COPY package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/next.config.js ./
COPY --from=builder /app/next-i18next.config.js ./
COPY --from=builder /app/instrumentation.ts ./
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh && mkdir -p /data
EXPOSE 3131
VOLUME ["/data"]
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["npm", "run", "start"]
