# ──────────────────────────────────────────
# Stage 1: Build Frontend
# ──────────────────────────────────────────
FROM oven/bun:alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package.json frontend/bun.lock* ./
RUN bun install
COPY frontend/ ./
RUN bun run build

# ──────────────────────────────────────────
# Stage 2: Build Backend
# ──────────────────────────────────────────
FROM golang:1.22-alpine AS backend-builder
WORKDIR /app/backend
COPY backend/go.mod backend/go.sum ./
RUN go mod download
COPY backend/ ./
# Copy frontend assets for embedding
COPY --from=frontend-builder /app/frontend/dist ./internal/api/dist
RUN CGO_ENABLED=0 go build -tags release -o recorbit ./cmd/server/main.go

# ──────────────────────────────────────────
# Stage 3: Final Image (Python for streamlink)
# ──────────────────────────────────────────
FROM python:3.12-alpine

WORKDIR /app

# Install ffmpeg, streamlink, and runtime dependencies
RUN apk add --no-cache \
    ffmpeg \
    curl \
    ca-certificates && \
    pip install --no-cache-dir streamlink

# Copy compiled binary from builder
COPY --from=backend-builder /app/backend/recorbit .

# Data volume for recordings and the SQLite DB
VOLUME ["/app/data"]

EXPOSE 3000

ENTRYPOINT ["/app/recorbit"]
