FROM node:24-bookworm-slim AS build
WORKDIR /project
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts --no-fund --no-audit
COPY . .
RUN npm run typecheck && npm run build

FROM node:24-bookworm-slim AS app
ENV NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production
WORKDIR /project
COPY --from=build --chown=node:node /project/package*.json ./
COPY --from=build --chown=node:node /project/node_modules ./node_modules
COPY --from=build --chown=node:node /project/database ./database
COPY --from=build --chown=node:node /project/content ./content
COPY --from=build --chown=node:node /project/web ./web
USER node
EXPOSE 3000
CMD ["./node_modules/.bin/next", "start", "web", "-H", "0.0.0.0", "-p", "3000"]
