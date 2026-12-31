import { useEffect, useState } from 'react'

import { Icon } from './icons'
import { dismissToast, getToasts, subscribeToasts } from './toast'
import type { ToastItem } from './toast'

export function Toaster() {
  const [items, setItems] = useState<ToastItem[]>(() => getToasts())

  useEffect(() => subscribeToasts(setItems), [])

  if (items.length === 0) return null

  return (
    <div className="rw-toasts" role="status" aria-live="polite">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`rw-toast rw-toast--${item.kind}`}
          onClick={() => dismissToast(item.id)}
        >
          <Icon
            name={
              item.kind === 'success'
                ? 'Check'
                : item.kind === 'error'
                  ? 'X'
                  : item.kind === 'warning'
                    ? 'Alert'
                    : 'Info'
            }
            size={14}
          />
          <span>{item.message}</span>
        </button>
      ))}
    </div>
  )
}
