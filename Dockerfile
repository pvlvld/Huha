# Runtime base: node-caged (pointer compression) by default, or a stock node image for A/B.
ARG RUNTIME_IMAGE=platformatic/node-caged:slim

FROM node:alpine AS build
RUN apk add rsync
WORKDIR /usr/src/app
COPY package*.json .
COPY prisma ./prisma/
RUN npm install
COPY . .
RUN npm run build

FROM ${RUNTIME_IMAGE} AS production
WORKDIR /usr/src/app
COPY package*.json .
RUN npm ci --only=production
COPY prisma ./prisma/
RUN npx prisma generate
COPY --from=build /usr/src/app/build ./build
COPY ./data ./data
# .env is not baked into the image (.dockerignore); compose passes it via env_file.
# Same V8 flags as the pm2 run, so the only difference is the runtime.
CMD ["node", "--expose-gc", "--optimize_for_size", "--max_old_space_size=1024", "build/index.js"]
EXPOSE 80
EXPOSE 8443
