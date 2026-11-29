FROM python:3.12-slim

WORKDIR /app

COPY apps/api/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY apps/api/ .

ENV ENVIRONMENT=production
ENV DATABASE_URL=postgresql+psycopg2://confidex:confidex@db:5432/confidex
ENV CORS_ORIGINS=http://localhost:5173,http://localhost:3000

EXPOSE 8000

# Apply Alembic schema migrations first; only run demo seed outside production
CMD ["sh", "-c", "python -m alembic upgrade head && if [ \"$ENVIRONMENT\" = \"production\" ]; then python -m app.seed --production-bootstrap; else python -m app.seed; fi && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]
