interface ExamMetaProps {
  documentName?: string
  topic?: string
  round: number
}

/** 화면 위쪽의 "자료 이름 · 주제 · 회차" 줄 */
export default function ExamMeta({ documentName, topic, round }: ExamMetaProps) {
  return (
    <div className="meta">
      {documentName && <span>{documentName}</span>}
      <span>{topic ? `주제: ${topic}` : 'AI 직접 출제'}</span>
      {round > 1 && <span className="tag">다시 풀기 {round - 1}회차</span>}
    </div>
  )
}
