from fastapi import APIRouter
from schemas.exam import ExamSheet, ExamStartRequest, AnswerSubmitRequest
from services import exam_service
from core.deps import StudyGraph
from fastapi.responses import StreamingResponse

router = APIRouter(prefix="/api/exams", tags=["exams"])

# FastAPI yield 로 데이터를 순차적으로 전송 => Nginx 가 데이터를 버퍼에 모았다가 전달할 수 있음
SSE_HEADERS = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}


def _sse_response(events) -> StreamingResponse:
    return StreamingResponse(
        events, media_type="text/event-stream", headers=SSE_HEADERS
    )


@router.post("", response_model=ExamSheet)
def start_exam(body: ExamStartRequest, graph: StudyGraph):
    return exam_service.start_exam(graph=graph, topic=body.topic, limit=body.limit)


@router.get("/{exam_id}")
def get_exam(exam_id: str, graph: StudyGraph):
    return exam_service.get_exam(graph=graph, exam_id=exam_id)


@router.post("/{exam_id}/answers")
def submit_answers(exam_id: str, graph: StudyGraph, body: AnswerSubmitRequest):
    return exam_service.submit_answers(
        graph=graph, exam_id=exam_id, answers=body.answers
    )


@router.post("/{exam_id}/retry")
def retry_exam(exam_id: str, graph: StudyGraph):
    return exam_service.retry_exam(exam_id=exam_id, graph=graph)


@router.post("/stream")
def start_exam_stream(body: ExamStartRequest, graph: StudyGraph):
    return _sse_response(
        exam_service.stream_start(graph=graph, topic=body.topic, limit=body.limit)
    )


@router.post("/{exam_id}/retry/stream")
def retry_exam_stream(exam_id: str, graph: StudyGraph):
    return _sse_response(exam_service.stream_retry(exam_id=exam_id, graph=graph))
