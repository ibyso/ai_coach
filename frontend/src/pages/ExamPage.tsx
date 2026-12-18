import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { ApiError, errorMessage, isAbort } from '../api/client.ts'
import { listDocuments } from '../api/documents.ts'
import { getExam, retryExamStream, submitAnswers } from '../api/exams.ts'
import type { Answer, ExamSheet, ExamStatus } from '../api/types.ts'
import Alert from '../components/Alert.tsx'
import GeneratingView from '../components/GeneratingView.tsx'
import QuizView from '../components/QuizView.tsx'
import ResultView from '../components/ResultView.tsx'
import { useGeneration } from '../hooks/useGeneration.ts'

/** 설정 화면에서 navigate 로 넘겨주는 값 */
export interface ExamLocationState {
  sheet?: ExamSheet
  documentName?: string
}

/** 시험지를 받았다는 것은 답안을 기다리는 단계라는 뜻 */
function fromSheet(sheet: ExamSheet): ExamStatus {
  return { ...sheet, phase: 'answer', result: null }
}

function emptyAnswers(exam: ExamSheet): Answer[] {
  return exam.questions.map(() => null)
}

/**
 * 시험지 → 채점 결과 → (다시 풀기) → 시험지 …
 *
 * 설정 화면에서 넘어올 때는 시험지를 navigate state 로 받아 바로 보여 주고,
 * 새로고침했을 때는 GET /api/exams/{id} 로 지금 단계(phase)를 받아 이어서 보여 준다.
 */
export default function ExamPage() {
  const { examId = '' } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const generation = useGeneration()

  const passedState = (location.state ?? {}) as ExamLocationState
  const passed = passedState.sheet?.exam_id === examId ? passedState.sheet : undefined

  const [exam, setExam] = useState<ExamStatus | null>(passed ? fromSheet(passed) : null)
  const [answers, setAnswers] = useState<Answer[]>(passed ? emptyAnswers(passed) : [])
  const [documentName, setDocumentName] = useState(passedState.documentName ?? '')
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  // 넘겨받은 시험지는 한 번만 쓴다. 브라우저는 새로고침해도 history state 를 유지하므로,
  // 지우지 않으면 채점이 끝난 뒤 새로고침했을 때 옛 시험지가 다시 보인다.
  useEffect(() => {
    const state = location.state as ExamLocationState | null
    if (state?.sheet) {
      const next: ExamLocationState = { documentName: state.documentName }
      navigate(location.pathname, { replace: true, state: next })
    }
  }, [location, navigate])

  function showExam(next: ExamStatus) {
    setExam(next)
    if (next.phase === 'answer') setAnswers(emptyAnswers(next))
  }

  async function reload() {
    try {
      showExam(await getExam(examId))
    } catch (e) {
      setLoadError(errorMessage(e))
    }
  }

  // 새로고침으로 들어온 경우: 서버에 저장된 상태로 복구
  useEffect(() => {
    if (exam) return
    let ignore = false
    getExam(examId)
      .then((status) => !ignore && showExam(status))
      .catch((e: unknown) => !ignore && setLoadError(errorMessage(e)))
    return () => {
      ignore = true
    }
  }, [examId, exam])

  // 자료 이름을 모르면(새로고침) 목록에서 찾는다
  useEffect(() => {
    if (documentName || !exam) return
    let ignore = false
    listDocuments()
      .then((docs) => {
        const doc = docs.find((d) => d.id === exam.document_id)
        if (!ignore && doc) setDocumentName(doc.filename)
      })
      .catch(() => {})
    return () => {
      ignore = true
    }
  }, [documentName, exam])

  function handleChange(index: number, option: number) {
    setAnswers((prev) => prev.map((a, i) => (i === index ? option : a)))
  }

  async function handleSubmit() {
    setError('')
    setSubmitting(true)
    try {
      const result = await submitAnswers(examId, answers)
      setExam((prev) => (prev ? { ...prev, phase: 'result', result, round: result.round } : prev))
      window.scrollTo({ top: 0 })
    } catch (e) {
      // 다른 탭에서 이미 제출한 경우 등: 서버 상태로 맞춘다
      if (e instanceof ApiError && e.status === 409) await reload()
      setError(errorMessage(e))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleRetry() {
    setError('')
    try {
      const sheet = await generation.run((handlers) => retryExamStream(examId, handlers))
      generation.reset()
      showExam(fromSheet(sheet))
      window.scrollTo({ top: 0 })
    } catch (e) {
      generation.reset()
      if (isAbort(e)) await reload()            // 취소: 서버에서 멈춘 상태를 다시 읽는다
      else setError(errorMessage(e))
    }
  }

  function handleQuit() {
    if (window.confirm('시험을 그만둘까요? 지금까지 고른 답은 저장되지 않습니다.')) navigate('/study')
  }

  const goSetup = () => navigate('/study')

  if (generation.progress) {
    return (
      <GeneratingView
        documentName={documentName}
        topic={exam?.topic}
        progress={generation.progress}
        onCancel={generation.cancel}
      />
    )
  }

  if (loadError) {
    return (
      <div className="stack">
        <Alert type="error">{loadError}</Alert>
        <div>
          <button type="button" className="btn btn-primary" onClick={goSetup}>
            출제 설정으로
          </button>
        </div>
      </div>
    )
  }

  if (!exam) return <p className="muted">시험을 불러오는 중…</p>

  if (exam.phase === 'generating') {
    // 문제를 만드는 도중에 연결이 끊긴 시험 (새로고침, 취소)
    return (
      <div className="stack">
        <Alert>문제를 만드는 도중에 중단된 시험입니다. 새로 시작해 주세요.</Alert>
        <div>
          <button type="button" className="btn btn-primary" onClick={goSetup}>
            출제 설정으로
          </button>
        </div>
      </div>
    )
  }

  if (exam.phase === 'result' && exam.result) {
    return (
      <ResultView
        topic={exam.topic}
        result={exam.result}
        documentName={documentName}
        onRetry={() => void handleRetry()}
        onFinish={goSetup}
        error={error}
      />
    )
  }

  return (
    <QuizView
      exam={exam}
      documentName={documentName}
      answers={answers}
      onChange={handleChange}
      onSubmit={() => void handleSubmit()}
      submitting={submitting}
      error={error}
      onQuit={handleQuit}
    />
  )
}
