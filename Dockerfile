# syntax=docker/dockerfile:1
# One image = the built web app + PocketBase serving it and the API.
# Multi-stage: the Node toolchain is only used to build, it isn't in the final image.

# ---- 1. Build the web app (always on the build machine's CPU, output is plain files) ----
FROM --platform=$BUILDPLATFORM node:22-alpine AS web
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- 2. Download PocketBase for the target CPU (amd64 laptop, arm64 Raspberry Pi) ----
FROM alpine:3.22 AS pocketbase
ARG PB_VERSION=0.40.6
ARG TARGETARCH
WORKDIR /tmp
RUN wget -q https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip \
         https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/checksums.txt \
 && grep "linux_${TARGETARCH}.zip" checksums.txt | sha256sum -c - \
 && unzip -q pocketbase_${PB_VERSION}_linux_${TARGETARCH}.zip pocketbase

# ---- 3. Final image ----
FROM alpine:3.22
RUN apk add --no-cache ca-certificates tzdata \
 && adduser -D -H -u 1000 pocketbase \
 && mkdir -p /pb/pb_data && chown pocketbase /pb/pb_data
COPY --from=pocketbase /tmp/pocketbase /usr/local/bin/pocketbase
COPY server/pb_migrations /pb/pb_migrations
COPY server/pb_hooks /pb/pb_hooks
COPY --from=web /app/dist /pb/pb_public
USER pocketbase
WORKDIR /pb
EXPOSE 8090
VOLUME /pb/pb_data
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8090/api/health || exit 1
CMD ["pocketbase", "serve", "--http=0.0.0.0:8090", "--dir=/pb/pb_data", "--migrationsDir=/pb/pb_migrations", "--hooksDir=/pb/pb_hooks", "--publicDir=/pb/pb_public"]
