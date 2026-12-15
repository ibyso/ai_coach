from fastapi import FastAPI, Request
from core.lifespan import lifespan
from routers import exams
from core.exceptions import AppError
from fastapi.responses import JSONResponse

app = FastAPI(title="AI Coach Project", version="1.0", lifespan=lifespan)
app.include_router(exams.router)


@app.exception_handler(AppError)
async def app_error_handler(request: Request, exc: AppError):
    """서비스에서 낸 예외를 HTTP 응답으로 변경"""
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})


@app.get("/api/health")
def health():
    return {"status": "ok"}
