import { useRef, type ChangeEvent } from 'react'
import type { CoachDocument } from '../api/types.ts'

const MAX_MB = 10

function statusText(doc: CoachDocument): string {
  if (doc.status === 'ready') return `조각 ${doc.chunk_count}개 · 준비됨`
  if (doc.status === 'processing') return '처리 중'
  return '처리 실패'
}

interface DocumentListProps {
  documents: CoachDocument[]
  loading: boolean
  selectedId: number | null
  onSelect: (id: number) => void
  uploading: boolean
  onUpload: (file: File) => void
  onDelete: (doc: CoachDocument) => void
  onError: (message: string) => void
}

/** 1. 학습 자료: 목록에서 하나를 고르고, 새 자료를 올리거나 지운다 */
export default function DocumentList({
  documents, loading, selectedId, onSelect, uploading, onUpload, onDelete, onError,
}: DocumentListProps) {
  const fileRef = useRef<HTMLInputElement>(null)

  function handleFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''                     // 같은 파일을 다시 골라도 change 가 일어나게
    if (!file) return
    if (file.size > MAX_MB * 1024 * 1024) {
      onError(`파일이 너무 큽니다. ${MAX_MB}MB 이하만 올릴 수 있습니다.`)
      return
    }
    onUpload(file)
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>1. 학습 자료</h2>
        <button type="button" className="btn btn-outline" disabled={uploading} onClick={() => fileRef.current?.click()}>
          {uploading ? '올리는 중…' : '자료 올리기'}
        </button>
        <input ref={fileRef} type="file" accept=".pdf,.txt,.md" hidden onChange={handleFile} />
      </div>

      {uploading && <p className="hint">글자를 읽고 조각으로 나눈 뒤 검색용으로 저장하고 있습니다. 자료가 크면 1분 가까이 걸립니다.</p>}
      {loading && <p className="hint">자료 목록을 불러오는 중…</p>}
      {!loading && documents.length === 0 && (
        <p className="empty">올린 자료가 없습니다. PDF, TXT, MD 파일을 올려 주세요. (10MB 이하)</p>
      )}

      <div className="doc-list">
        {documents.map((doc) => {
          const ready = doc.status === 'ready'
          const selected = doc.id === selectedId
          return (
            <div key={doc.id} className={`doc ${selected ? 'selected' : ''} ${ready ? '' : 'unavailable'}`}>
              <label className="doc-main">
                <input
                  type="radio"
                  name="document"
                  checked={selected}
                  disabled={!ready}
                  onChange={() => onSelect(doc.id)}
                />
                <span className="doc-text">
                  <span className="doc-name">{doc.filename}</span>
                  {doc.status === 'failed' && doc.fail_reason && <span className="doc-reason">{doc.fail_reason}</span>}
                </span>
                <span className="doc-status">{statusText(doc)}</span>
              </label>
              <button type="button" className="btn-text" onClick={() => onDelete(doc)} aria-label={`${doc.filename} 삭제`}>
                삭제
              </button>
            </div>
          )
        })}
      </div>
    </section>
  )
}
