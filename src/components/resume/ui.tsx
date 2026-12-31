import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, DragEvent, ReactNode } from 'react'

import { Icon } from './icons'

/* ------------------------------ Modal ------------------------------ */

export interface ModalProps {
  open: boolean
  onClose: () => void
  title?: ReactNode
  description?: ReactNode
  children: ReactNode
  footer?: ReactNode
  width?: number | string
  className?: string
}

export function Modal({ open, onClose, title, description, children, footer, width = 520, className }: ModalProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      className="rw-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className={`rw-modal${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        style={{ maxWidth: typeof width === 'number' ? `${width}px` : width }}
      >
        {(title || description) && (
          <div className="rw-modal-head">
            <div className="rw-modal-heading">
              {title && <h3 className="rw-modal-title">{title}</h3>}
              {description && <p className="rw-modal-desc">{description}</p>}
            </div>
            <button type="button" className="rw-icon-btn" onClick={onClose} aria-label="关闭">
              <Icon name="X" size={16} />
            </button>
          </div>
        )}
        <div className="rw-modal-body">{children}</div>
        {footer && <div className="rw-modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmText = '删除',
  danger = true,
  onCancel,
  onConfirm
}: {
  open: boolean
  title: string
  description?: string
  confirmText?: string
  danger?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      description={description}
      width={420}
      footer={
        <>
          <button type="button" className="rw-btn rw-btn-ghost" onClick={onCancel}>
            取消
          </button>
          <button
            type="button"
            className={`rw-btn ${danger ? 'rw-btn-danger' : 'rw-btn-primary'}`}
            onClick={onConfirm}
          >
            {confirmText}
          </button>
        </>
      }
    >
      {null}
    </Modal>
  )
}

/* ------------------------------ 表单控件 ------------------------------ */

export function Switch({
  checked,
  onChange,
  disabled
}: {
  checked: boolean
  onChange: (next: boolean) => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      className={`rw-switch${checked ? ' is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="rw-switch-thumb" />
    </button>
  )
}

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  ariaLabel
}: {
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  ariaLabel?: string
}) {
  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0
  return (
    <input
      className="rw-range"
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      aria-label={ariaLabel}
      style={{ '--rw-range-p': `${Math.min(100, Math.max(0, percent))}%` } as CSSProperties}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  )
}

export function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  onChange
}: {
  label?: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  onChange: (value: number) => void
}) {
  const clamp = (next: number) => Math.min(max, Math.max(min, next))
  return (
    <label className="rw-number-field">
      {label && <span className="rw-number-label">{label}</span>}
      <span className="rw-number-control">
        <button type="button" tabIndex={-1} aria-label="减少" onClick={() => onChange(clamp(value - step))}>
          −
        </button>
        <input
          type="number"
          value={Number.isFinite(value) ? value : 0}
          min={min}
          max={max}
          step={step}
          onChange={(event) => {
            const next = Number(event.target.value)
            if (Number.isFinite(next)) onChange(clamp(next))
          }}
        />
        {unit && <span className="rw-number-unit">{unit}</span>}
        <button type="button" tabIndex={-1} aria-label="增加" onClick={() => onChange(clamp(value + step))}>
          +
        </button>
      </span>
    </label>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className
}: {
  options: Array<{ value: T; label: ReactNode; title?: string }>
  value: T
  onChange: (value: T) => void
  className?: string
}) {
  return (
    <div className={`rw-seg${className ? ` ${className}` : ''}`} role="group">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          title={option.title}
          aria-pressed={option.value === value}
          className={`rw-seg-item${option.value === value ? ' is-active' : ''}`}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/* ------------------------------ 拖拽排序 ------------------------------ */

export function useDragSort<T>(items: T[], onReorder: (next: T[]) => void) {
  const dragIndex = useRef<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)

  const handleProps = (index: number) => ({
    draggable: true,
    onDragStart: (event: DragEvent) => {
      dragIndex.current = index
      event.dataTransfer.effectAllowed = 'move'
      event.dataTransfer.setData('text/plain', String(index))
    },
    onDragEnd: () => {
      dragIndex.current = null
      setOverIndex(null)
    }
  })

  const rowProps = (index: number) => ({
    onDragOver: (event: DragEvent) => {
      if (dragIndex.current === null) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      if (overIndex !== index) setOverIndex(index)
    },
    onDrop: (event: DragEvent) => {
      event.preventDefault()
      const from = dragIndex.current
      dragIndex.current = null
      setOverIndex(null)
      if (from === null || from === index) return
      const next = [...items]
      const [moved] = next.splice(from, 1)
      next.splice(index, 0, moved)
      onReorder(next)
    }
  })

  return { handleProps, rowProps, overIndex }
}

/* ------------------------------ 媒体查询 ------------------------------ */

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(query).matches : false
  )

  useEffect(() => {
    const mql = window.matchMedia(query)
    const handler = () => setMatches(mql.matches)
    handler()
    mql.addEventListener('change', handler)
    return () => mql.removeEventListener('change', handler)
  }, [query])

  return matches
}
