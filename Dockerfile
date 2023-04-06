FROM node:19-alpine AS build
RUN apk add rsync
WORKDIR /usr/src/app
COPY prisma ./prisma/
COPY package*.json .
RUN npm install
RUN npx prisma generate
COPY . .
RUN npm run build

FROM node:19-alpine AS production
WORKDIR /usr/src/app
COPY package*.json .
RUN npm ci --only=production
COPY --from=build /usr/src/app/node_modules/@prisma/ ./node_modules/@prisma
COPY --from=build /usr/src/app/build ./build
CMD ["node", "build/index.js"]
EXPOSE 80
EXPOSE 8443