# Python 베이스 이미지
# uv run python --version 으로 나온 것과 일치
FROM python:3.14.6-slim

# uv --version
COPY --from=ghcr.io/astral-sh/uv:0.13.13 /uv /uvx /bin/

# 환경변수 설정
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    UV_LINK_MODE=copy \
    PATH="/app/.venv/bin:$PATH"

# 컨테이너 내부 작업 디렉터리
WORKDIR /app

# 의존성 관련 파일 먼저 복사
COPY pyproject.toml uv.lock ./

# 운영 환경 의존성 설치
RUN uv sync --locked --no-dev --no-install-project

# 애플리케이션 소스 코드 복사
COPY . .

# 프로젝트 설치
RUN uv sync --locked --no-dev

# 일반 사용자 생성
RUN groupadd --system appuser \
    && useradd --system --gid appuser --create-home appuser \
    && chown -R appuser:appuser /app

# root가 아닌 일반 사용자로 실행
USER appuser

# FastAPI 포트
EXPOSE 8000

# FastAPI 서버 실행
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]