import { useEffect, useRef, useState } from 'react'

import { AddSectionModal } from './AddSectionModal'
import { EditPanel } from './EditPanel'
import { ExportDialog } from './ExportDialog'
import { Icon } from './icons'
import { PreviewPane } from './PreviewPane'
import { Rail } from './Rail'
import type { RailMode } from './Rail'
import { SyncDialog } from './SyncDialog'
import { useResumeStore } from './store'
import { toast } from './toast'
import { Segmented, useMediaQuery } from './ui'

function TitleInput({ title, onCommit }: { title: string; onCommit: (next: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const cancelled = useRef(false)

  return (
    <input
      className="rw-title-input"
      value={draft ?? title}
      aria-label="重命名简历"
      title="点击修改简历名称"
      onChange={(event) => {
        cancelled.current = false
        setDraft(event.target.value)
      }}
      onBlur={() => {
        const raw = draft ?? title
        setDraft(null)
        if (cancelled.current) {
          cancelled.current = false
          return
        }
        const next = raw.trim()
        if (!next) onCommit('未命名简历')
        else if (next !== title) onCommit(next)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
        if (event.key === 'Escape') {
          cancelled.current = true
          setDraft(null)
          event.currentTarget.blur()
        }
      }}
    />
  )
}

function MobileSectionChips() {
  const resume = useResumeStore((state) => state.activeResume)
  const setActiveSection = useResumeStore((state) => state.setActiveSection)
  const [addOpen, setAddOpen] = useState(false)

  if (!resume) return null
  const sections = [...resume.menuSections].sort((a, b) => a.order - b.order)
  return (
    <div className="rw-m-chips">
      {sections.map((section) => (
        <button
          key={section.id}
          type="button"
          className={`rw-chip${resume.activeSection === section.id ? ' is-active' : ''}${section.enabled === false ? ' is-off' : ''}`}
          onClick={() => setActiveSection(section.id)}
        >
          <Icon name={section.icon} size={13} />
          {section.title}
        </button>
      ))}
      <button type="button" className="rw-chip rw-chip-add" onClick={() => setAddOpen(true)}>
        <Icon name="Plus" size={13} />
        添加章节
      </button>
      <AddSectionModal open={addOpen} onClose={() => setAddOpen(false)} />
    </div>
  )
}

/** 编辑器：顶栏 + 左侧操作栏 + 编辑区 + A4 实时预览 */
export function Editor() {
  const resume = useResumeStore((state) => state.activeResume)
  const closeEditor = useResumeStore((state) => state.closeEditor)
  const updateResumeTitle = useResumeStore((state) => state.updateResumeTitle)
  const duplicateResume = useResumeStore((state) => state.duplicateResume)
  const updateGlobalSettings = useResumeStore((state) => state.updateGlobalSettings)
  const undo = useResumeStore((state) => state.undo)
  const redo = useResumeStore((state) => state.redo)
  const canUndo = useResumeStore((state) => (state.history[state.activeResumeId ?? '']?.length ?? 0) > 0)
  const canRedo = useResumeStore((state) => (state.future[state.activeResumeId ?? '']?.length ?? 0) > 0)
  const isNarrow = useMediaQuery('(max-width: 1023px)')

  const [mode, setMode] = useState<RailMode>('content')
  const [mobileTab, setMobileTab] = useState<'content' | 'style' | 'template' | 'preview'>('content')
  const [collapsed, setCollapsed] = useState({ edit: false, preview: false })
  const [exportOpen, setExportOpen] = useState(false)
  const [syncOpen, setSyncOpen] = useState(false)
  const [editWidth, setEditWidth] = useState(460)
  const shellRef = useRef<HTMLDivElement>(null)

  // 编辑器占满一屏：锁住 body 滚动并隐藏站点页脚，离开页面时清理；
  // 通过站内导航离开时收起编辑器，下次从导航栏进来回到简历列表（刷新仍恢复编辑器）。
  useEffect(() => {
    document.body.classList.add('rw-editing')
    const cleanup = () => document.body.classList.remove('rw-editing')
    const onSwap = () => {
      cleanup()
      useResumeStore.getState().closeEditor()
    }
    document.addEventListener('astro:before-swap', onSwap)
    return () => {
      document.removeEventListener('astro:before-swap', onSwap)
      cleanup()
    }
  }, [])

  if (!resume) return null

  const autoOnePage = Boolean(resume.globalSettings.autoOnePage)
  const pageBreakVisible = resume.globalSettings.pageBreakLinesVisible !== false
  const viewMode: 'edit' | 'preview' | 'all' =
    collapsed.edit && !collapsed.preview ? 'preview' : collapsed.preview && !collapsed.edit ? 'edit' : 'all'

  const setViewMode = (next: string) => {
    setCollapsed({ edit: next === 'preview', preview: next === 'edit' })
  }

  const startResize = (event: React.PointerEvent) => {
    event.preventDefault()
    const shell = shellRef.current
    if (!shell) return
    const startX = event.clientX
    const startWidth = editWidth
    const onMove = (moveEvent: PointerEvent) => {
      const next = Math.min(680, Math.max(340, startWidth + (moveEvent.clientX - startX)))
      setEditWidth(next)
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      document.body.classList.remove('rw-resizing')
    }
    document.body.classList.add('rw-resizing')
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  return (
    <div className="rw-editor">
      <header className="rw-editor-top">
        <div className="rw-editor-top-left">
          <button
            type="button"
            className="rw-icon-btn"
            title="返回简历列表"
            aria-label="返回简历列表"
            onClick={() => closeEditor()}
          >
            <Icon name="ArrowLeft" size={16} />
          </button>
          <TitleInput key={resume.id} title={resume.title} onCommit={updateResumeTitle} />
          {!isNarrow && (
            <span className="rw-save-flag" title="所有修改自动保存在浏览器本地">
              <span className="rw-save-dot" />
              已自动保存
            </span>
          )}
        </div>

        <div className="rw-editor-top-center">
          {!isNarrow && (
            <Segmented
              className="rw-view-seg"
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: 'edit', label: '编辑' },
                { value: 'all', label: '双栏' },
                { value: 'preview', label: '预览' }
              ]}
            />
          )}
          {!isNarrow && <span className="rw-top-sep" />}
          {!isNarrow && (
            <button
              type="button"
              className="rw-top-btn"
              title="复制当前简历"
              onClick={() => {
                const nextId = duplicateResume(resume.id)
                if (nextId) toast.success('已复制为新简历')
              }}
            >
              <Icon name="Copy" size={14} />
              <span>复制</span>
            </button>
          )}
          <button
            type="button"
            className={`rw-top-btn${autoOnePage ? ' is-active' : ''}`}
            title="自动一页纸：内容超出时整体轻微缩放"
            aria-pressed={autoOnePage}
            onClick={() => {
              updateGlobalSettings({ autoOnePage: !autoOnePage })
              toast.success(autoOnePage ? '已关闭自动一页纸' : '已开启自动一页纸')
            }}
          >
            <Icon name="Shrink" size={14} />
            <span>智能一页</span>
          </button>
          <button
            type="button"
            className={`rw-top-btn${pageBreakVisible ? ' is-active' : ''}`}
            title="分页参考线"
            aria-pressed={pageBreakVisible}
            onClick={() => updateGlobalSettings({ pageBreakLinesVisible: !pageBreakVisible })}
          >
            <Icon name="Separator" size={14} />
            <span>分页线</span>
          </button>
          <button
            type="button"
            className="rw-top-btn rw-top-icon"
            title="撤销"
            aria-label="撤销"
            disabled={!canUndo}
            onClick={undo}
          >
            <Icon name="Undo" size={15} />
          </button>
          <button
            type="button"
            className="rw-top-btn rw-top-icon"
            title="重做"
            aria-label="重做"
            disabled={!canRedo}
            onClick={redo}
          >
            <Icon name="Redo" size={15} />
          </button>
        </div>

        <div className="rw-editor-top-right">
          <button type="button" className="rw-btn rw-btn-ghost rw-btn-sm rw-top-backup" onClick={() => setSyncOpen(true)}>
            <Icon name="FolderSync" size={14} />
            {!isNarrow && <span>本地备份</span>}
          </button>
          <button type="button" className="rw-btn rw-btn-primary rw-btn-sm" onClick={() => setExportOpen(true)}>
            <Icon name="Download" size={14} />
            导出
          </button>
        </div>
      </header>

      {isNarrow ? (
        <div className="rw-m-editor">
          <div className="rw-m-tabs" role="tablist">
            {(
              [
                ['content', '内容'],
                ['style', '样式'],
                ['template', '模板'],
                ['preview', '预览']
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={mobileTab === key}
                className={`rw-m-tab${mobileTab === key ? ' is-active' : ''}`}
                onClick={() => setMobileTab(key)}
              >
                {label}
              </button>
            ))}
          </div>
          {mobileTab === 'content' && <MobileSectionChips />}
          <div className="rw-m-pane" style={{ display: mobileTab === 'preview' ? 'none' : undefined }}>
            <EditPanel mode={mobileTab === 'preview' ? 'content' : mobileTab} />
          </div>
          <div className="rw-m-preview" style={{ display: mobileTab === 'preview' ? 'block' : 'none' }}>
            <PreviewPane onPickSection={() => setMobileTab('content')} />
          </div>
        </div>
      ) : (
        <div className="rw-editor-body" ref={shellRef}>
          <Rail
            mode={mode}
            onModeChange={(next) => {
              setMode(next)
              if (collapsed.edit) setCollapsed((prev) => ({ ...prev, edit: false }))
            }}
            onSectionSelected={() => {
              if (collapsed.edit) setCollapsed((prev) => ({ ...prev, edit: false }))
            }}
          />
          {!collapsed.edit && (
            <aside className="rw-edit-pane" style={{ width: `${editWidth}px` }}>
              <EditPanel mode={mode} />
            </aside>
          )}
          {!collapsed.edit && !collapsed.preview && (
            <div
              className="rw-resizer"
              role="separator"
              aria-orientation="vertical"
              title="拖动调整编辑区宽度"
              onPointerDown={startResize}
            />
          )}
          <div className={`rw-preview-pane${collapsed.preview ? ' is-hidden' : ''}`}>
            <PreviewPane />
          </div>
        </div>
      )}

      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} />
      <SyncDialog open={syncOpen} onClose={() => setSyncOpen(false)} />
    </div>
  )
}
