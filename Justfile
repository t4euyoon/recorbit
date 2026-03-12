# Justfile for chzzk-record-web-ui

# Default task: full build
all: build

# Alias
alias f := frontend
alias b := backend

# Start frontend development server (Same as `just run f`)
frontend:
    just run f

# Start backend development server with hot-reload (Same as `just run b`)
backend:
    just run b

# Build the project (target: f/frontend, b/backend, or empty for all)
build target="":
    @if [ "{{target}}" = "frontend" ] || [ "{{target}}" = "f" ]; then \
        just _build-frontend; \
    elif [ "{{target}}" = "backend" ] || [ "{{target}}" = "b" ]; then \
        just _build-backend; \
    elif [ "{{target}}" = "" ]; then \
        just _build-frontend; \
        just _build-backend; \
        echo "✅ Full Build complete: ./recorbit"; \
    else \
        echo "❌ Unknown target: {{target}}"; \
        exit 1; \
    fi

# Start services (target: f/frontend, b/backend, or empty for both)
run target="":
    @if [ "{{target}}" = "frontend" ] || [ "{{target}}" = "f" ]; then \
        cd frontend && bun run dev; \
    elif [ "{{target}}" = "backend" ] || [ "{{target}}" = "b" ]; then \
        cd backend && \
        (command -v air > /dev/null || (echo "air not found, installing..." && go install github.com/air-verse/air@latest)); \
        air --build.cmd "go build -o ./tmp/main ./cmd/server/main.go" --build.bin "./tmp/main"; \
    elif [ "{{target}}" = "" ]; then \
        echo "▶ Starting All Services (Frontend + Backend)..."; \
        just run backend & just run frontend; \
    else \
        echo "❌ Unknown target: {{target}}"; \
        exit 1; \
    fi

# Clean up build artifacts and temporary files
clean:
    rm -rf backend/tmp backend/release frontend/dist
    @echo "✨ Cleaned up build artifacts."

# --- Internal Build Recipes (Private) ---

_build-frontend:
    @echo "▶ Building Frontend..."
    cd frontend && bun install && bun run build

_build-backend:
    @echo "▶ Preparing Frontend Assets for Embedding..."
    mkdir -p backend/internal/api/dist
    cp -r frontend/dist/* backend/internal/api/dist/
    @echo "▶ Building Backend (Release Mode)..."
    cd backend && go build -tags release -o ./release/recorbit ./cmd/server/main.go
