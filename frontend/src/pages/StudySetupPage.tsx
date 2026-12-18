import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { errorMessage, isAbort } from '../api/client.ts'
import { deleteDocument, listDocuments, uploadDocument } from '../api/documents.ts'
import { startExamStream } from '../api/exams.ts'
import type { CoachDocument, ExamStartRequest } from '../api/types.ts'
import Alert from '../components/Alert.tsx'
import DocumentList from '../components/DocumentList.tsx'
import GeneratingView from '../components/GeneratingView.tsx'
import { useGeneration } from '../hooks/useGeneration.ts'
import type { ExamLocationState } from './ExamPage.tsx'

const PRESETS = [5, 10, 20]

type Mode = 'topic' | 'auto'

/** 출제 설정 → (시작하기) → 문제 생성 중 → 시험지 화면으로 이동 */
export default function StudySetupPage() {
  const navigate = useNavigate()
  const generation = useGeneration()

  const [documents, setDocuments] = useState<CoachDocument[]>([])
  const [loadingDocs, setLoadingDocs] = useState(true)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [uploading, setUploading] = useState(false)

  const [mode, setMode] = useState<Mode>('topic')
  const [topic, setTopic] = useState('')
  const [preset, setPreset] = useState(5)
  const [custom, setCustom] = useState('')           // 직접 입력 칸. 비어 있으면 preset 사용

  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // 자료 목록은 화면이 열릴 때 한 번 불러온다 (GET 이라 두 번 실행돼도 안전)
  useEffect(() => {
    let ignore = false
    listDocuments()
      .then((docs) => {
        if (ignore) return
        setDocuments(docs)
        setSelectedId((cur) => cur ?? docs.find((d) => d.status === 'ready')?.id ?? null)
      })
      .catch((e: unknown) => !ignore && setError(errorMessage(e)))
      .finally(() => !ignore && setLoadingDocs(false))
    return () => {
      ignore = true
    }
  }, [])

  const selected = documents.find((d) => d.id === selectedId)
  const limit = custom === '' ? preset : Number(custom)

  async function handleUpload(file: File) {
    setError('')
    setNotice('')
    setUploading(true)
    try {
      const doc = await uploadDocument(file)
      setDocuments((prev) => [doc, ...prev.filter((d) => d.id !== doc.id)])
      if (doc.status === 'ready') {
        setSelectedId(doc.id)
        setNotice(`'${doc.filename}'을(를) 올렸습니다. 조각 ${doc.chunk_count}개로 나눴습니다.`)
      } else {
        setError(`'${doc.filename}'을(를) 처리하지 못했습니다. ${doc.fail_reason ?? ''}`)
      }
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setUploading(false)
    }
  }

  async function handleDelete(doc: CoachDocument) {
    if (!window.confirm(`'${doc.filename}'을(를) 삭제할까요? 이 자료로 만든 검색 데이터도 함께 지워집니다.`)) return
    setError('')
    try {
      await deleteDocument(doc.id)
      setDocuments((prev) => prev.filter((d) => d.id !== doc.id))
      if (selectedId === doc.id) setSelectedId(null)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  function validate(): string {
    if (!selected || selected.status !== 'ready') return '출제할 자료를 골라 주세요.'
    if (mode === 'topic' && !topic.trim()) return '주제를 입력하거나 AI 직접 출제를 골라 주세요.'
    if (topic.trim().length > 50) return '주제는 50자까지 입력할 수 있습니다.'
    if (!Number.isInteger(limit) || limit < 1 || limit > 30) return '문제 수는 1~30 사이로 정해 주세요.'
    return ''
  }

  async function handleStart() {
    const message = validate()
    setError(message)
    setNotice('')
    if (message || !selected) return

    const body: ExamStartRequest = {
      document_id: selected.id,
      topic: mode === 'topic' ? topic.trim() : '',
      limit,
    }
    try {
      const sheet = await generation.run((handlers) => startExamStream(body, handlers))
      if (sheet.questions.length === 0) {
        // 자료에 없는 주제: 시험지 대신 안내를 보여 주고 설정 화면에 남는다
        generation.reset()
        setNotice(sheet.notice || '자료에서 문제를 낼 내용을 찾지 못했습니다.')
        return
      }
      const state: ExamLocationState = { sheet, documentName: selected.filename }
      navigate(`/study/exams/${sheet.exam_id}`, { state })
    } catch (e) {
      generation.reset()
      if (!isAbort(e)) setError(errorMessage(e))
    }
  }

  if (generation.progress) {
    return (
      <GeneratingView
        documentName={selected?.filename}
        topic={mode === 'topic' ? topic.trim() : ''}
        progress={generation.progress}
        onCancel={generation.cancel}
      />
    )
  }

  return (
    <div className="stack">
      <div>
        <h1>학습 코치</h1>
        <p className="muted">자료를 고르고 출제 방식을 정하면 객관식 문제를 풉니다.</p>
      </div>

      <Alert type="error">{error}</Alert>
      <Alert>{notice}</Alert>

      <DocumentList
        documents={documents}
        loading={loadingDocs}
        selectedId={selectedId}
        onSelect={setSelectedId}
        uploading={uploading}
        onUpload={handleUpload}
        onDelete={handleDelete}
        onError={setError}
      />

      <section className="card">
        <h2>2. 출제 방식</h2>
        <div className="mode-grid">
          <label className={`mode ${mode === 'topic' ? 'selected' : ''}`}>
            <span className="mode-title">
              <input type="radio" name="mode" checked={mode === 'topic'} onChange={() => setMode('topic')} />
              주제 지정
            </span>
            <span className="muted small">입력한 주제와 관련된 내용에서 출제합니다.</span>
          </label>
          <label className={`mode ${mode === 'auto' ? 'selected' : ''}`}>
            <span className="mode-title">
              <input type="radio" name="mode" checked={mode === 'auto'} onChange={() => setMode('auto')} />
              AI 직접 출제
            </span>
            <span className="muted small">자료 전체에서 고르게 출제합니다.</span>
          </label>
        </div>
        {mode === 'topic' && (
          <>
            <label htmlFor="topic" className="field-label">
              주제
            </label>
            <input
              id="topic"
              className="input"
              type="text"
              maxLength={50}
              value={topic}
              placeholder={selected?.sections.length ? `예: ${selected.sections.slice(0, 3).join(', ')}` : '예: 페이지 교체'}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleStart()
              }}
            />
            <p className="hint">자료에 관련 내용이 적으면 요청한 수만큼 출제되지 않을 수 있습니다.</p>
            {selected && selected.sections.length > 0 && (
              <div className="chips">
                {selected.sections.slice(0, 12).map((s) => (
                  <button key={s} type="button" className="chip chip-button" onClick={() => setTopic(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      <section className="card">
        <h2>3. 문제 수</h2>
        <div className="count-row">
          {PRESETS.map((n) => (
            <button
              key={n}
              type="button"
              className={`count ${custom === '' && preset === n ? 'selected' : ''}`}
              onClick={() => {
                setPreset(n)
                setCustom('')
              }}
            >
              {n}
            </button>
          ))}
          <label htmlFor="custom" className="muted small">
            직접 입력 (1~30)
          </label>
          <input
            id="custom"
            className="input input-count"
            type="number"
            min={1}
            max={30}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
          />
        </div>
        <p className="hint">문제를 모두 푼 뒤 한꺼번에 채점합니다. 틀린 개념은 채점 후에 다시 풀 수 있습니다.</p>
      </section>

      <div>
        <button type="button" className="btn btn-primary btn-lg" onClick={() => void handleStart()}>
          시작하기
        </button>
      </div>
    </div>
  )
}
