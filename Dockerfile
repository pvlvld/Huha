FROM node:20-alpine AS build
RUN apk add rsync
WORKDIR /usr/src/app
COPY package*.json .
COPY prisma ./prisma/
RUN npm install
COPY . .
RUN npm run build

FROM node:20-alpine AS production
WORKDIR /usr/src/app
COPY package*.json .
RUN npm ci --only=production
COPY prisma ./prisma/
RUN npx prisma generate
COPY --from=build /usr/src/app/build ./build
CMD ["node", "build/index.js"]
EXPOSE 80
EXPOSE 8443