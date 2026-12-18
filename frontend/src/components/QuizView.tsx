import type { Answer, ExamSheet } from '../api/types.ts'
import Alert from './Alert.tsx'
import ExamMeta from './ExamMeta.tsx'

const LABELS = ['①', '②', '③', '④']

interface QuizViewProps {
  exam: ExamSheet
  documentName: string
  answers: Answer[]
  onChange: (questionIndex: number, option: number) => void
  onSubmit: () => void
  submitting: boolean
  error: string
  onQuit: () => void
}

/** 시험지: 문제를 모두 보여 주고 한꺼번에 제출한다 */
export default function QuizView({ exam, documentName, answers, onChange, onSubmit, submitting, error, onQuit }: QuizViewProps) {
  const total = exam.questions.length
  const answered = answers.filter((a) => a !== null).length
  const unanswered = total - answered

  return (
    <div className="stack">
      <div className="quiz-top">
        <ExamMeta documentName={documentName} topic={exam.topic} round={exam.round} />
        <span className="pill">
          {answered} / {total} 답함
        </span>
      </div>
      <h1>{exam.topic ? `${exam.topic} ${total}문제` : `${total}문제`}</h1>
      <Alert>{exam.notice}</Alert>

      <ol className="questions">
        {exam.questions.map((q, i) => (
          <li key={q.no} className="card question">
            <p className="q-title">
              {q.no}. {q.question}
            </p>
            <div className="options">
              {q.options.map((option, j) => (
                <label key={j} className={`option ${answers[i] === j ? 'checked' : ''}`}>
                  <input type="radio" name={`q${q.no}`} checked={answers[i] === j} onChange={() => onChange(i, j)} />
                  <span className="option-no">{LABELS[j]}</span>
                  <span>{option}</span>
                </label>
              ))}
            </div>
          </li>
        ))}
      </ol>

      <section className="card submit-box">
        {unanswered > 0 && (
          <p className="warn">
            아직 답하지 않은 문제가 {unanswered}개 있습니다. 답하지 않은 문제는 오답으로 채점됩니다.
          </p>
        )}
        <Alert type="error">{error}</Alert>
        <div className="actions">
          <button type="button" className="btn btn-primary" disabled={submitting} onClick={onSubmit}>
            {submitting ? '채점 중…' : '제출하고 채점하기'}
          </button>
          <button type="button" className="btn btn-outline" disabled={submitting} onClick={onQuit}>
            시험 그만두기
          </button>
        </div>
        <p className="hint">제출하기 전에는 정답과 해설이 화면에 전달되지 않습니다.</p>
      </section>
    </div>
  )
}
