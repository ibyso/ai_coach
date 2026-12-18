import { postJson, postStream, request, type StreamHandlers } from './client.ts'
import type { Answer, ExamResult, ExamStartRequest, ExamStatus, ExamStreamEvent } from './types.ts'

export type ExamStreamHandlers = StreamHandlers<ExamStreamEvent>

/**
 * 시험 시작 (스트리밍).
 * 이벤트: prepared → progress … → sheet (시험지), 또는 error
 */
export function startExamStream(body: ExamStartRequest, handlers: ExamStreamHandlers): Promise<void> {
  return postStream<ExamStreamEvent>('/api/exams/stream', body, handlers)
}

/** 틀린 개념 다시 풀기 (스트리밍). 이벤트는 시작과 같다. */
export function retryExamStream(examId: string, handlers: ExamStreamHandlers): Promise<void> {
  return postStream<ExamStreamEvent>(`/api/exams/${examId}/retry/stream`, undefined, handlers)
}

/** 현재 상태 (새로고침 복구용) */
export function getExam(examId: string): Promise<ExamStatus> {
  return request<ExamStatus>(`/api/exams/${examId}`)
}

/** 답안 제출. answers: 문제 순서대로 0~3, 답하지 않은 문제는 null */
export function submitAnswers(examId: string, answers: Answer[]): Promise<ExamResult> {
  return postJson<ExamResult>(`/api/exams/${examId}/answers`, { answers })
}
