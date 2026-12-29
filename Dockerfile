# ==============================================================================
# PantaSaakshi (పంటసాక్షి) Production Multi-Stage Dockerfile
# Single Cloud Run Container: React (Vite) + FastAPI (Python 3.13)
# ==============================================================================

# Stage 1: Build Frontend
FROM node:22-alpine AS frontend-builder
WORKDIR /app/frontend

# Install dependencies
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --prefer-offline

# Copy source and build production bundle
COPY frontend/ ./
RUN npm run build

# Stage 2: Production Runtime
FROM python:3.13-slim AS runner

# Environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8080 \
    APP_ENV=production \
    FRONTEND_DIST=/app/frontend/dist

WORKDIR /app

# Install security updates, curl for container health check, and ffmpeg for audio decoding
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Create dedicated non-root user and group
RUN groupadd -g 10001 appuser && \
    useradd -u 10001 -g appuser -s /bin/bash -m appuser

# Install Python backend dependencies
COPY backend/requirements.txt ./backend/
RUN pip install --no-cache-dir -r backend/requirements.txt

# Copy backend application source
COPY backend/ ./backend/

# Copy compiled frontend from Stage 1
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

# Ensure appuser owns application directory
RUN chown -R appuser:appuser /app

# Switch to non-root execution
USER appuser

# Expose standard Cloud Run port
EXPOSE 8080

# Health check endpoint
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:${PORT:-8080}/health || exit 1

# Start Uvicorn bound to Cloud Run PORT environment variable
CMD ["sh", "-c", "exec uvicorn backend.app.main:app --host 0.0.0.0 --port ${PORT:-8080}"]
