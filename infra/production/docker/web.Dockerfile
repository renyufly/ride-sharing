# syntax=docker/dockerfile:1
FROM node:20-alpine AS dependencies
WORKDIR /app
COPY web/package.json web/package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM dependencies AS build
COPY web/ ./
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone
# Keep HTTP requests on the internal service name; runtime deployments use this alias.
ENV MATCHER_API_URL=http://matcher-api:8082
RUN npm run lint && npm run build
RUN mkdir -p public

FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
CMD ["node", "server.js"]
