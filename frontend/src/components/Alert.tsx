import type { ReactNode } from 'react'

interface AlertProps {
  type?: 'info' | 'error'
  children?: ReactNode
}

/** 안내(info) 또는 오류(error) 상자. 내용이 비어 있으면 그리지 않는다 */
export default function Alert({ type = 'info', children }: AlertProps) {
  if (!children) return null
  return (
    <div className={`alert alert-${type}`} role={type === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  )
}
