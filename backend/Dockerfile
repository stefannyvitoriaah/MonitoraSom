FROM node:20-alpine AS build
RUN apk add --no-cache openssl
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npx prisma generate --config prisma7.config.ts \
 && npx tsc -p tsconfig.build.json

FROM build AS prod-deps
RUN npm prune --omit=dev

FROM node:20-alpine AS production
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production

COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --chown=node:node package*.json ./

RUN mkdir -p uploads && chown node:node uploads

USER node
EXPOSE 3333

CMD ["node", "dist/server.js"]