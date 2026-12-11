#!/bin/sh
set -eu

# Unique names let independent jobs use the same Docker daemon safely.
suffix="$(date +%s)-$$"
network="matcher-ci-$suffix"
api="matcher-ci-api-$suffix"
web="matcher-ci-web-$suffix"

cleanup() {
    result=$?
    if [ "$result" -ne 0 ]; then
        docker logs "$api" 2>&1 || true
        docker logs "$web" 2>&1 || true
    fi
    docker rm -f "$web" "$api" >/dev/null 2>&1 || true
    docker network rm "$network" >/dev/null 2>&1 || true
    exit "$result"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

docker network create "$network" >/dev/null
# MongoDB integration and Kubernetes scaling are not needed for this isolated smoke test.
docker run -d --name "$api" --network "$network" --network-alias matcher-api \
    -e MATCHER_INTERNAL_TOKEN=ci-smoke-only matcher-api:ci >/dev/null
docker run -d --name "$web" --network "$network" matcher-web:ci >/dev/null
docker exec -i "$web" node --input-type=module < infra/ci/smoke.mjs
