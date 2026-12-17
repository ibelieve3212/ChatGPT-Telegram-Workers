FROM node:20-slim AS build

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"

RUN corepack disable && npm install -g pnpm@latest

COPY . /app
WORKDIR /app

RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile
RUN pnpm run build:local

# 独立构建运行时依赖: sqlite3 是原生模块，prebuilt 下载失败时会回退 node-gyp 编译，
# 需要 python3/make/g++。放在独立阶段里安装，既保证多架构构建成功，又不让工具链进入最终镜像。
FROM node:20-slim AS prod-deps

WORKDIR /app

COPY packages/apps/local/package-docker.json /app/package.json

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 make g++ \
    && rm -rf /var/lib/apt/lists/* \
    && npm install --omit=dev

FROM node:20-slim AS prod

WORKDIR /app

COPY --from=build /app/packages/apps/local/dist/index.js /app/dist/index.js
COPY --from=prod-deps /app/package.json /app/package.json
COPY --from=prod-deps /app/node_modules /app/node_modules

EXPOSE 8787

CMD ["node", "/app/dist/index.js"]