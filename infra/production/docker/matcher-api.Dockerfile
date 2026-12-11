# syntax=docker/dockerfile:1
ARG GO_VERSION=1.25
FROM golang:${GO_VERSION}-alpine AS build
WORKDIR /src
ENV CGO_ENABLED=0 GOTOOLCHAIN=local

COPY go.mod go.sum ./
RUN go mod download
COPY cmd/ ./cmd/
COPY internal/ ./internal/
COPY shared/ ./shared/

# Building the release image also runs the backend checks.
RUN go vet ./... && go test -count=1 ./...
RUN go build -trimpath -ldflags="-s -w" -o /out/matcher-api ./cmd/matcherapi

FROM alpine:3.22 AS runtime
WORKDIR /app
COPY --from=build /etc/ssl/certs/ca-certificates.crt /etc/ssl/certs/ca-certificates.crt
COPY --from=build /out/matcher-api ./matcher-api
USER 10001:10001
EXPOSE 8082
ENTRYPOINT ["/app/matcher-api"]
