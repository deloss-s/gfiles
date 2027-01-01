# syntax=docker/dockerfile:1

# Compiled on the builder's own platform for the platform of the image: no emulation.
FROM --platform=$BUILDPLATFORM golang:1.25-alpine AS build
ARG TARGETOS TARGETARCH
WORKDIR /src
COPY . .
# Short commit hash shown next to the version in Settings
ARG COMMIT=
RUN export CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH && \
    go vet ./... && \
    go build -trimpath -ldflags="-s -w -X main.commit=${COMMIT}" -o /out/gfiles .

FROM alpine:3.22
# Links the package on GitHub to the repository
LABEL org.opencontainers.image.source=https://github.com/deloss-s/gfiles
# ffmpeg: video previews in the grid; libarchive-tools: bsdtar for archives
RUN apk add --no-cache ca-certificates tzdata wget ffmpeg libarchive-tools && mkdir -p /data
COPY --from=build /out/gfiles /usr/local/bin/gfiles
ENV GFILES_ROOT=/data \
    GFILES_ADDR=:13000
EXPOSE 13000
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:13000/ || exit 1
ENTRYPOINT ["/usr/local/bin/gfiles"]
