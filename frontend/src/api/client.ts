/**
 * API 호출 공통 처리.
 *
 * - 실패 응답(4xx, 5xx)은 ApiError 로 던진다. 화면은 error.message 를 그대로 보여 주면 된다.
 * - 다음 단계(로그인)에서 토큰을 붙일 때는 withAuth() 한 곳만 고치면 된다.
 */
export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/** catch 로 받은 값에서 화면에 보여 줄 문장을 꺼낸다 */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '알 수 없는 오류가 발생했습니다.'
}

/** 취소 버튼(AbortController)으로 끊은 경우인지 */
export function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

/** FastAPI 오류 응답 본문 */
interface ErrorBody {
  detail?: string | { msg: string }[]
}

/** 백엔드의 오류 응답 본문에서 사용자에게 보여 줄 문장을 꺼낸다. */
async function readErrorMessage(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as ErrorBody
    // 서비스 예외(AppError): {"detail": "문장"}
    if (typeof body.detail === 'string') return body.detail
    // FastAPI 요청 검증 오류(422): {"detail": [{"msg": ...}, ...]}
    if (Array.isArray(body.detail)) return body.detail.map((d) => d.msg).join(', ')
  } catch {
    // 본문이 JSON 이 아님 (서버 다운, 프록시 오류 등)
  }
  if (res.status >= 500) return '서버에서 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
  return `요청을 처리하지 못했습니다. (${res.status})`
}

function withAuth(headers: Record<string, string> = {}): Record<string, string> {
  // 로그인 단계에서: return { ...headers, Authorization: `Bearer ${token}` }
  return headers
}

async function send(path: string, init: RequestInit & { headers?: Record<string, string> }): Promise<Response> {
  let res: Response
  try {
    res = await fetch(path, { ...init, headers: withAuth(init.headers) })
  } catch (e) {
    if (isAbort(e)) throw e
    throw new ApiError(0, '서버에 연결할 수 없습니다. 백엔드가 실행 중인지 확인해 주세요.')
  }
  if (!res.ok) throw new ApiError(res.status, await readErrorMessage(res))
  return res
}

/** JSON 응답을 T 로 받는다. 204 응답이면 undefined */
export async function request<T>(path: string, init: RequestInit & { headers?: Record<string, string> } = {}): Promise<T> {
  const res = await send(path, init)
  if (res.status === 204) return undefined as T
  return (await res.json()) as T
}

export function postJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export interface StreamHandlers<E> {
  onEvent: (message: E) => void
  signal?: AbortSignal
}

/**
 * POST 로 SSE 스트림을 열고, 이벤트가 올 때마다 onEvent({ event, data }) 를 부른다.
 *
 * 브라우저의 EventSource 는 GET 만 되고 본문을 보낼 수 없어서 fetch 로 직접 읽는다.
 * 스트림을 열기 전의 오류(404, 409, 422)는 ApiError 로 던지고,
 * 스트림 도중의 오류는 서버가 error 이벤트로 보낸다.
 *
 * E 는 이 스트림에서 올 수 있는 이벤트들의 타입 (예: ExamStreamEvent)
 */
export async function postStream<E extends { event: string; data: unknown }>(
  path: string,
  body: unknown,
  { onEvent, signal }: StreamHandlers<E>,
): Promise<void> {
  const res = await send(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  })
  if (!res.body) throw new ApiError(0, '스트림 응답을 읽을 수 없습니다.')

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      // 네트워크는 이벤트 경계와 상관없이 잘라서 보내므로, 빈 줄(\n\n)이 나올 때까지 모은다
      buffer += value.replace(/\r\n/g, '\n')
      let end: number
      while ((end = buffer.indexOf('\n\n')) !== -1) {
        const message = parseSse(buffer.slice(0, end))
        buffer = buffer.slice(end + 2)
        // 서버가 보내는 이벤트 이름과 데이터 모양은 E 로 약속되어 있다 (런타임 검사는 하지 않음)
        if (message) onEvent(message as E)
      }
    }
  } catch (e) {
    // onEvent 가 던진 오류나 중단(abort): 연결을 닫고 그대로 올려 보낸다
    await reader.cancel().catch(() => {})
    throw e
  }
}

/** "event: progress\ndata: {...}" 한 덩어리를 { event, data } 로 바꾼다. */
function parseSse(raw: string): { event: string; data: unknown } | null {
  let event = 'message'
  const lines: string[] = []
  for (const line of raw.split('\n')) {
    if (line.startsWith('event:')) event = line.slice(6).trim()
    else if (line.startsWith('data:')) lines.push(line.slice(5).trimStart())
  }
  if (lines.length === 0) return null
  return { event, data: JSON.parse(lines.join('\n')) as unknown }
}
