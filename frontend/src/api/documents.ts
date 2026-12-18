import { request } from './client.ts'
import type { CoachDocument } from './types.ts'

export function listDocuments(): Promise<CoachDocument[]> {
  return request<CoachDocument[]>('/api/documents')
}

/**
 * 자료 업로드. 임베딩까지 끝난 뒤에 응답이 오므로 시간이 걸린다.
 * 형식 오류(확장자, 크기)는 422 로 실패하고, 내용 문제(글자 없음 등)는 status 'failed' 로 돌아온다.
 */
export function uploadDocument(file: File): Promise<CoachDocument> {
  const form = new FormData()
  form.append('file', file)            // FormData 는 Content-Type 을 브라우저가 정하게 둔다
  return request<CoachDocument>('/api/documents', { method: 'POST', body: form })
}

export function deleteDocument(documentId: number): Promise<void> {
  return request<void>(`/api/documents/${documentId}`, { method: 'DELETE' })
}
