/**
 * 백엔드 응답 모델과 같은 모양의 타입.
 * 백엔드 schemas/document.py, schemas/exam.py 를 고치면 여기도 함께 고친다.
 */

// ---- 자료 (schemas/document.py) ----

export type DocumentStatus = 'processing' | 'ready' | 'failed'

export interface CoachDocument {
  id: number
  filename: string
  status: DocumentStatus
  chunk_count: number
  sections: string[]            // 슬라이드형 자료의 단원 목록
  fail_reason: string | null
  created_at: string            // ISO 날짜 문자열
}

// ---- 시험 (schemas/exam.py) ----

export type Phase = 'generating' | 'answer' | 'result'

/** 보기 번호 0~3, 답하지 않은 문제는 null */
export type Answer = number | null

export interface ExamStartRequest {
  document_id: number
  topic: string                 // 비우면 AI 직접 출제
  limit: number                 // 1~30
}

/** 시험지에 보여 줄 문제. 정답이 들어 있지 않다 */
export interface QuestionPublic {
  no: number
  question: string
  options: string[]
}

export interface ExamSheet {
  exam_id: string
  document_id: number
  topic: string
  round: number
  notice: string
  questions: QuestionPublic[]
}

export interface ResultItem {
  no: number
  question: string
  correct: boolean
  your_answer: string | null
  correct_answer: string
  explanation: string
  concept: string
  section: string | null
  pages: string
}

export interface ExamResult {
  exam_id: string
  round: number
  total: number
  correct: number
  items: ResultItem[]
  wrong_concepts: string[]
  can_retry: boolean
}

/** GET /api/exams/{id}: 새로고침했을 때 어느 화면을 보여 줄지 정하는 정보 */
export interface ExamStatus extends ExamSheet {
  phase: Phase
  result: ExamResult | null
}

// ---- 스트리밍 이벤트 (exam_service._stream) ----

export type ExamStreamEvent =
  | { event: 'prepared'; data: { exam_id: string; round: number; total: number; notice: string } }
  | { event: 'progress'; data: { done: number; total: number } }
  | { event: 'sheet'; data: ExamSheet }
  | { event: 'error'; data: { detail: string } }
