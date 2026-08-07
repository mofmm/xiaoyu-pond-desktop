import type { ReactNode } from 'react'

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="form-field">
      <span className="form-label">{label}{hint && <em>{hint}</em>}</span>
      {children}
    </label>
  )
}
