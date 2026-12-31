import { useState } from 'react'
import type { ReactNode } from 'react'

import { Icon } from './icons'
import { ConfirmModal, useDragSort } from './ui'

export interface ItemPanelProps<T extends { id: string; visible?: boolean }> {
  items: T[]
  summary: (item: T) => string
  editor: (item: T, patch: (changes: Partial<T>) => void) => ReactNode
  onChange: (items: T[]) => void
  onCreate: () => T
  addLabel: string
  emptyLabel: string
}

/** 条目型章节的通用外壳：拖拽排序、逐条显隐、删除确认、展开编辑 */
export function ItemPanel<T extends { id: string; visible?: boolean }>({
  items,
  summary,
  editor,
  onChange,
  onCreate,
  addLabel,
  emptyLabel
}: ItemPanelProps<T>) {
  const [expandedId, setExpandedId] = useState<string | null>(items[0]?.id ?? null)
  const [pendingDelete, setPendingDelete] = useState<T | null>(null)
  const [prevItems, setPrevItems] = useState(items)

  if (prevItems !== items) {
    const appended = items[items.length - 1]
    const appendedOne =
      Boolean(appended) &&
      items.length === prevItems.length + 1 &&
      !prevItems.some((each) => each.id === appended.id)
    setPrevItems(items)
    if (appendedOne) setExpandedId(appended.id)
    else if (expandedId && !items.some((each) => each.id === expandedId)) {
      setExpandedId(items[0]?.id ?? null)
    }
  }

  const drag = useDragSort(items, onChange)
  const patchItem = (item: T, changes: Partial<T>) => {
    onChange(items.map((each) => (each.id === item.id ? { ...each, ...changes } : each)))
  }

  return (
    <div className="rw-item-panel">
      {items.length === 0 && <p className="rw-empty-hint rw-empty-hint--box">{emptyLabel}</p>}
      <div className="rw-item-list">
        {items.map((item, index) => {
          const expanded = expandedId === item.id
          const visible = item.visible !== false
          return (
            <div
              key={item.id}
              className={`rw-item-card${drag.overIndex === index ? ' is-over' : ''}${expanded ? ' is-open' : ''}`}
              {...drag.rowProps(index)}
            >
              <div className="rw-item-card-head">
                <span className="rw-grip" title="拖动排序" {...drag.handleProps(index)}>
                  <Icon name="Grip" size={16} />
                </span>
                <button
                  type="button"
                  className="rw-item-summary"
                  onClick={() => setExpandedId(expanded ? null : item.id)}
                >
                  <span className={visible ? '' : 'rw-strike'}>{summary(item) || '未命名条目'}</span>
                </button>
                <button
                  type="button"
                  className="rw-icon-btn rw-icon-btn-sm"
                  title={visible ? '在简历中隐藏' : '在简历中显示'}
                  aria-label={visible ? '在简历中隐藏' : '在简历中显示'}
                  onClick={() => patchItem(item, { visible: !visible } as Partial<T>)}
                >
                  <Icon name={visible ? 'Eye' : 'EyeOff'} size={15} />
                </button>
                <button
                  type="button"
                  className="rw-icon-btn rw-icon-btn-sm rw-icon-btn--danger"
                  title="删除条目"
                  aria-label="删除条目"
                  onClick={() => setPendingDelete(item)}
                >
                  <Icon name="Trash" size={15} />
                </button>
                <button
                  type="button"
                  className={`rw-item-chevron${expanded ? ' is-open' : ''}`}
                  aria-label={expanded ? '收起' : '展开'}
                  onClick={() => setExpandedId(expanded ? null : item.id)}
                >
                  <Icon name="ChevronDown" size={15} />
                </button>
              </div>
              {expanded && (
                <div className="rw-item-card-body">{editor(item, (changes) => patchItem(item, changes))}</div>
              )}
            </div>
          )
        })}
      </div>

      <button
        type="button"
        className="rw-btn rw-btn-outline rw-btn-block rw-btn-dashed"
        onClick={() => {
          const created = onCreate()
          onChange([...items, created])
          setExpandedId(created.id)
        }}
      >
        <Icon name="Plus" size={14} />
        {addLabel}
      </button>

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="删除这个条目？"
        description="该条目会从简历中移除，可用「撤销」恢复。"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return
          const remaining = items.filter((each) => each.id !== pendingDelete.id)
          onChange(remaining)
          if (expandedId === pendingDelete.id) setExpandedId(remaining[remaining.length - 1]?.id ?? null)
          setPendingDelete(null)
        }}
      />
    </div>
  )
}
