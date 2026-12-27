# The same version as BUN_VERSION in CI.
FROM oven/bun:1.5.0-slim
ENV NODE_ENV=production
WORKDIR /usr/src/app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production
COPY prisma ./prisma/
COPY prisma.config.ts ./
RUN bunx --bun prisma generate
COPY src ./src
COPY data ./data
# .env is not baked into the image (.dockerignore); compose passes it via env_file.
# Uid 1000, so that the files the bot rewrites in the mounted data/ do not become root's.
USER bun
CMD ["bun", "src/main.ts"]
