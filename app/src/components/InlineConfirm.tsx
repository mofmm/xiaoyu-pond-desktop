import { useState } from 'react'

export function InlineConfirm({ label, message = '确认删除？', confirmLabel = '删除', onConfirm, disabled, disabledHint }: {
  label: string
  message?: string
  confirmLabel?: string
  onConfirm: () => void
  disabled?: boolean
  disabledHint?: string
}) {
  const [arming, setArming] = useState(false)
  if (!arming) {
    return (
      <button className="danger-link" type="button" disabled={disabled} onClick={() => setArming(true)} title={disabled ? disabledHint : label}>
        {label}
      </button>
    )
  }
  return (
    <span className="inline-confirm">
      <span>{message}</span>
      <button className="danger-link" type="button" onClick={onConfirm}>{confirmLabel}</button>
      <button className="link-button" type="button" onClick={() => setArming(false)}>取消</button>
    </span>
  )
}
