FROM oven/bun:1-slim
WORKDIR /usr/src/app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY prisma ./prisma/
COPY prisma.config.ts ./
RUN bunx --bun prisma generate
COPY src ./src
COPY data ./data
# .env is not baked into the image (.dockerignore); compose passes it via env_file.
CMD ["bun", "src/index.ts"]
