import type { ExamResult, ResultItem as ResultItemData } from '../api/types.ts'
import Alert from './Alert.tsx'
import ExamMeta from './ExamMeta.tsx'

function ResultItem({ item, documentName }: { item: ResultItemData; documentName: string }) {
  if (item.correct) {
    return (
      <li className="card result-item">
        <p className="q-title">
          {item.no}. {item.question}
        </p>
        <div className="row">
          <span className="muted">내 답: {item.your_answer}</span>
          <span className="badge badge-ok">정답</span>
        </div>
      </li>
    )
  }
  return (
    <li className="card result-item wrong">
      <div className="row">
        <p className="q-title">
          {item.no}. {item.question}
        </p>
        <span className="badge badge-ng">오답</span>
      </div>
      <dl className="answer-grid">
        <dt>내 답</dt>
        <dd className={item.your_answer === null ? 'muted' : 'mine'}>{item.your_answer ?? '답하지 않음'}</dd>
        <dt>정답</dt>
        <dd className="right">{item.correct_answer}</dd>
      </dl>
      <p className="explanation">{item.explanation}</p>
      <p className="source">
        근거: {documentName ? `${documentName} ` : ''}
        {item.pages}쪽{item.section ? ` (${item.section})` : ''} · 개념: {item.concept}
      </p>
    </li>
  )
}

interface ResultViewProps {
  topic: string
  result: ExamResult
  documentName: string
  onRetry: () => void
  onFinish: () => void
  error: string
}

/** 채점 결과와 "틀린 개념 다시 풀기" */
export default function ResultView({ topic, result, documentName, onRetry, onFinish, error }: ResultViewProps) {
  const wrongCount = result.items.filter((it) => !it.correct).length

  return (
    <div className="stack">
      <ExamMeta documentName={documentName} topic={topic} round={result.round} />
      <div>
        <h1>
          {result.total}문제 중 {result.correct}문제 정답
        </h1>
        <p className="muted">{wrongCount > 0 ? '틀린 문제는 해설과 함께 표시됩니다.' : '모두 맞혔습니다.'}</p>
      </div>

      <ol className="questions">
        {result.items.map((item) => (
          <ResultItem key={item.no} item={item} documentName={documentName} />
        ))}
      </ol>

      <section className="card retry-box">
        <Alert type="error">{error}</Alert>
        {result.can_retry ? (
          <>
            <h2>틀린 개념에 대해 문제를 다시 풀까요?</h2>
            <div className="chips">
              {result.wrong_concepts.map((c) => (
                <span key={c} className="chip">
                  {c}
                </span>
              ))}
            </div>
            <p className="muted">틀린 개념마다 새 문제를 하나씩 만들어 {wrongCount}문제를 다시 풉니다.</p>
            <div className="actions">
              <button type="button" className="btn btn-primary" onClick={onRetry}>
                다시 풀기 ({wrongCount}문제)
              </button>
              <button type="button" className="btn btn-outline" onClick={onFinish}>
                끝내기
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="muted">
              {wrongCount === 0 ? '틀린 문제가 없어 이 시험을 마칩니다.' : '다시 풀기는 2번까지 할 수 있습니다.'}
            </p>
            <div className="actions">
              <button type="button" className="btn btn-primary" onClick={onFinish}>
                새 시험 시작
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
