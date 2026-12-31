import { useState } from 'react'

import { AddSectionModal } from './AddSectionModal'
import { Icon } from './icons'
import { useResumeStore } from './store'
import { STYLE_GROUPS, styleAnchorId } from './StylePanel'
import type { MenuSection } from './types'
import { useDragSort } from './ui'

export type RailMode = 'content' | 'style' | 'template'

const MODES: Array<{ key: RailMode; icon: string; label: string }> = [
  { key: 'content', icon: 'LayoutList', label: '内容' },
  { key: 'style', icon: 'Palette', label: '样式' },
  { key: 'template', icon: 'LayoutTemplate', label: '模板' }
]

function RailSectionButton({
  item,
  active,
  onClick
}: {
  item: MenuSection
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      title={item.enabled === false ? `${item.title}（已隐藏）` : item.title}
      className={`rw-rail-btn rw-rail-sec${active ? ' is-active' : ''}${item.enabled === false ? ' is-off' : ''}`}
    >
      <Icon name={item.icon} size={16} />
      <span>{item.title}</span>
    </button>
  )
}

/** 编辑器左侧操作栏：内容（章节列表）/ 样式（分组锚点）/ 模板 */
export function Rail({
  mode,
  onModeChange,
  onSectionSelected
}: {
  mode: RailMode
  onModeChange: (mode: RailMode) => void
  onSectionSelected?: () => void
}) {
  const resume = useResumeStore((state) => state.activeResume)
  const setActiveSection = useResumeStore((state) => state.setActiveSection)
  const reorderSections = useResumeStore((state) => state.reorderSections)
  const [addOpen, setAddOpen] = useState(false)

  const menuSections = resume ? [...resume.menuSections].sort((a, b) => a.order - b.order) : []
  const basicSection = menuSections.find((section) => section.id === 'basic')
  const draggableSections = menuSections.filter((section) => section.id !== 'basic')
  const drag = useDragSort<MenuSection>(draggableSections, reorderSections)

  if (!resume) return null

  return (
    <aside className="rw-rail">
      <div className="rw-rail-modes">
        {MODES.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`rw-rail-btn rw-rail-mode${mode === item.key ? ' is-active' : ''}`}
            aria-pressed={mode === item.key}
            title={item.label}
            onClick={() => onModeChange(item.key)}
          >
            <Icon name={item.icon} size={17} />
            <span>{item.label}</span>
          </button>
        ))}
      </div>
      <div className="rw-rail-sep" />
      <div className="rw-rail-body">
        {mode === 'content' && (
          <>
            {basicSection && (
              <RailSectionButton
                item={basicSection}
                active={resume.activeSection === basicSection.id}
                onClick={() => {
                  setActiveSection(basicSection.id)
                  onSectionSelected?.()
                }}
              />
            )}
            <div className="rw-rail-list">
              {draggableSections.map((item, index) => (
                <div
                  key={item.id}
                  className={`rw-rail-item${drag.overIndex === index ? ' is-over' : ''}`}
                  {...drag.rowProps(index)}
                >
                  <span className="rw-rail-grip" title="拖动排序" {...drag.handleProps(index)}>
                    <Icon name="Grip" size={12} />
                  </span>
                  <RailSectionButton
                    item={item}
                    active={resume.activeSection === item.id}
                    onClick={() => {
                      setActiveSection(item.id)
                      onSectionSelected?.()
                    }}
                  />
                </div>
              ))}
            </div>
            <button type="button" className="rw-rail-btn rw-rail-add" onClick={() => setAddOpen(true)}>
              <Icon name="Plus" size={16} />
              <span>添加章节</span>
            </button>
            <AddSectionModal open={addOpen} onClose={() => setAddOpen(false)} />
          </>
        )}

        {mode === 'style' && (
          <div className="rw-rail-list">
            {STYLE_GROUPS.map((group) => (
              <button
                key={group.key}
                type="button"
                className="rw-rail-btn rw-rail-sec"
                title={group.label}
                onClick={() =>
                  document
                    .getElementById(styleAnchorId(group.key))
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
              >
                <Icon name={group.icon} size={16} />
                <span>{group.label}</span>
              </button>
            ))}
          </div>
        )}

        {mode === 'template' && <p className="rw-rail-tip">在右侧模板墙中点选</p>}
      </div>
    </aside>
  )
}
