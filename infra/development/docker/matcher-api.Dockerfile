FROM alpine
WORKDIR /app

COPY --chmod=755 build/matcher-api /app/matcher-api

EXPOSE 8082

ENTRYPOINT ["/app/matcher-api"]
