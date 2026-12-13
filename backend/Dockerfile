FROM golang:1.22-alpine AS build
WORKDIR /src
COPY go.mod go.sum* ./
RUN go mod download || true
COPY . .
RUN go mod tidy && CGO_ENABLED=0 go build -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/api /api
# Local fallback for hosts without a persistent disk. On Render, set
# PHOTO_STORAGE=gridfs so uploads live in MongoDB instead (see render.yaml).
ENV PHOTO_DIR=/tmp/photos
EXPOSE 8080
USER nonroot:nonroot
ENTRYPOINT ["/api"]
