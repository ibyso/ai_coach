import type { Progress } from '../hooks/useGeneration.ts'
import ExamMeta from './ExamMeta.tsx'

interface GeneratingViewProps {
  documentName?: string
  topic?: string
  progress: Progress
  onCancel: () => void
}

/** 문제 생성 중 화면 */
export default function GeneratingView({ documentName, topic, progress, onCancel }: GeneratingViewProps) {
  const { done, total, notice, round } = progress
  const percent = total ? Math.round((done / total) * 100) : 0

  return (
    <div className="stack">
      <ExamMeta documentName={documentName} topic={topic} round={round} />
      <section className="card generating">
        <h1>{round > 1 ? '틀린 개념으로 새 문제를 만들고 있습니다' : '문제를 만들고 있습니다'}</h1>
        <p className="muted">자료에서 관련 내용을 찾아 한 문제씩 만듭니다. 문제 수가 많으면 시간이 걸립니다.</p>

        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total ?? 0} aria-valuenow={done}>
          <div className="progress-bar" style={{ width: `${percent}%` }} />
        </div>
        <p className="progress-text">
          {total === null ? '자료에서 관련 내용을 찾는 중…' : `${done} / ${total} 문제 생성됨`}
        </p>
        {notice && <p className="hint">{notice}</p>}

        <div className="actions">
          <button type="button" className="btn btn-outline" onClick={onCancel}>
            취소
          </button>
        </div>
      </section>
    </div>
  )
}
