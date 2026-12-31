export type ToastKind = 'success' | 'error' | 'info' | 'warning'

export type ToastItem = {
  id: number
  kind: ToastKind
  message: string
}

type Listener = (items: ToastItem[]) => void

let nextId = 1
let items: ToastItem[] = []
const listeners = new Set<Listener>()
const timers = new Map<number, ReturnType<typeof setTimeout>>()

function emit() {
  for (const listener of listeners) listener(items)
}

export function dismissToast(id: number) {
  const timer = timers.get(id)
  if (timer) {
    clearTimeout(timer)
    timers.delete(id)
  }
  items = items.filter((item) => item.id !== id)
  emit()
}

function push(kind: ToastKind, message: string, duration = 2800) {
  const id = nextId++
  items = [...items.slice(-3), { id, kind, message }]
  emit()
  const timer = setTimeout(() => dismissToast(id), duration)
  timers.set(id, timer)
}

export const toast = {
  success: (message: string, duration?: number) => push('success', message, duration),
  error: (message: string, duration?: number) => push('error', message, duration ?? 4200),
  info: (message: string, duration?: number) => push('info', message, duration),
  warning: (message: string, duration?: number) => push('warning', message, duration ?? 3600)
}

export function subscribeToasts(listener: Listener): () => void {
  listeners.add(listener)
  listener(items)
  return () => {
    listeners.delete(listener)
  }
}

export function getToasts(): ToastItem[] {
  return items
}
