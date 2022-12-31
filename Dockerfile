FROM node:18-alpine AS build
RUN apk add rsync
WORKDIR /usr/src/app
COPY package*.json .
RUN npm install
COPY . .
RUN npm run build

FROM node:16-alpine AS production
WORKDIR /usr/src/app
COPY package*.json .
COPY .env .
RUN npm ci --only=production
COPY --from=build /usr/src/app/build ./build
CMD ["node", "build/index.js"]
EXPOSE 80
EXPOSE 8443