import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../api/client.ts'
import type { ExamStreamHandlers } from '../api/exams.ts'
import type { ExamSheet } from '../api/types.ts'

export interface Progress {
  done: number
  total: number | null          // prepared 이벤트를 받기 전에는 null
  notice: string
  round: number
}

/**
 * "문제 생성 중" 화면의 상태를 관리한다. 시작과 다시 풀기에서 함께 쓴다.
 *
 *   const generation = useGeneration()
 *   const sheet = await generation.run((handlers) => startExamStream(body, handlers))
 *
 * 스트림은 버튼 클릭(이벤트 핸들러)에서 시작한다. useEffect 에서 시작하면 개발 모드의
 * StrictMode 가 effect 를 두 번 실행해서 시험이 두 개 만들어진다.
 */
export function useGeneration() {
  const [progress, setProgress] = useState<Progress | null>(null)
  const controllerRef = useRef<AbortController | null>(null)

  // 화면을 떠나면(다른 메뉴 클릭 등) 스트림을 끊는다
  useEffect(() => () => controllerRef.current?.abort(), [])

  async function run(openStream: (handlers: ExamStreamHandlers) => Promise<void>): Promise<ExamSheet> {
    const controller = new AbortController()
    controllerRef.current = controller
    setProgress({ done: 0, total: null, notice: '', round: 1 })

    // 콜백 안에서 채우는 값은 객체에 담는다 (let 변수는 TypeScript 가 콜백 안의 대입을 추적하지 못함)
    const received: { sheet: ExamSheet | null } = { sheet: null }
    try {
      await openStream({
        signal: controller.signal,
        onEvent: (message) => {
          // message.event 로 좁히면 message.data 의 타입이 자동으로 정해진다
          switch (message.event) {
            case 'prepared': {
              const { total, notice, round } = message.data
              setProgress({ done: 0, total, notice, round })
              break
            }
            case 'progress': {
              const { done, total } = message.data
              setProgress((p) => (p ? { ...p, done, total } : p))
              break
            }
            case 'sheet':
              received.sheet = message.data
              break
            case 'error':
              throw new ApiError(500, message.data.detail)
          }
        },
      })
    } finally {
      controllerRef.current = null
    }
    if (!received.sheet) throw new ApiError(0, '시험지를 받지 못했습니다. 다시 시도해 주세요.')
    return received.sheet
  }

  function cancel() {
    controllerRef.current?.abort()
  }

  function reset() {
    setProgress(null)
  }

  return { progress, run, cancel, reset }
}
