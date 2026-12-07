FROM python:3.12-slim AS builder

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1

WORKDIR /app

RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

COPY pyproject.toml ./
COPY app ./app
# Sekin yoki beqaror tarmoqda build yiqilmasligi uchun qayta urinishlar.
RUN pip install --no-cache-dir --no-compile --retries 10 --timeout 60 --upgrade pip \
    && pip install --no-cache-dir --no-compile --retries 10 --timeout 60 .

# C-extensions (asyncpg, pydantic-core, sqlalchemy) ichidagi debug
# belgilarni olib tashlash — final image hajmi uchun.
RUN apt-get update \
    && apt-get install -y --no-install-recommends binutils \
    && find /opt/venv -type f -name '*.so' -exec strip --strip-unneeded {} + \
    && apt-get purge -y --auto-remove binutils \
    && rm -rf /var/lib/apt/lists/*

# Test bosqichi: dev bog'liqliklari (pytest, ruff) bilan. Yakuniy image'ga
# kirmaydi; `docker compose --profile test run --rm test` orqali ishlatiladi.
FROM builder AS test

RUN pip install --no-cache-dir --no-compile --retries 10 --timeout 60 ".[dev]"

COPY migrations ./migrations
COPY alembic.ini ./
COPY scripts ./scripts
RUN chmod +x ./scripts/entrypoint.sh

CMD ["pytest"]


FROM python:3.12-slim AS runtime

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PATH="/opt/venv/bin:$PATH"

RUN useradd --create-home --uid 1000 app

WORKDIR /app

COPY --from=builder /opt/venv /opt/venv
COPY --chown=app:app app ./app
COPY --chown=app:app migrations ./migrations
COPY --chown=app:app alembic.ini ./
COPY --chown=app:app scripts ./scripts

# Image hajmini kamaytirish: runtime uchun keraksiz pip/cache fayllari.
RUN rm -rf \
        /opt/venv/lib/python3.12/site-packages/pip \
        /opt/venv/lib/python3.12/site-packages/pip-* \
        /opt/venv/lib/python3.12/site-packages/setuptools \
        /opt/venv/lib/python3.12/site-packages/setuptools-* \
        /opt/venv/lib/python3.12/site-packages/wheel \
        /opt/venv/lib/python3.12/site-packages/wheel-* \
        /opt/venv/bin/pip* \
        /opt/venv/bin/wheel* \
        /usr/local/lib/python3.12/site-packages/pip \
        /usr/local/lib/python3.12/site-packages/pip-* \
        /usr/local/bin/pip* \
    && find /opt/venv /usr/local/lib/python3.12 -type d -name __pycache__ -prune -exec rm -rf {} + \
    && find /opt/venv /usr/local/lib/python3.12 -type f -name '*.pyc' -delete \
    && chmod +x ./scripts/entrypoint.sh

USER app

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD python -c "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:' + os.getenv('PORT', '8000') + '/api/v1/health', timeout=3)"

ENTRYPOINT ["./scripts/entrypoint.sh"]
