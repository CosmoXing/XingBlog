/**
 * 简历工坊页面（列表页 + 编辑器入口）。
 * 功能参考自 MmzMing/ToolBox 的「简历工坊」（https://github.com/MmzMing/ToolBox，MIT License © 2026 mmzhiku），
 * 在本站以 React 重新实现并适配站点视觉风格。
 */
import { useMemo, useRef, useState } from 'react'

import { AIConfigDialog } from './AIConfigDialog'
import { RESUME_IMPORT_MAX_BYTES, DEFAULT_GLOBAL_SETTINGS } from './constants'
import { Editor } from './Editor'
import { Icon } from './icons'
import { PaperThumb } from './PaperThumb'
import { sampleResume } from './initial-data'
import type { ResumeSeed } from './initial-data'
import { MyResumeDialog } from './MyResumeDialog'
import { MY_RESUME, createMyResumeCopy } from './my-resume'
import { TEMPLATE_CONFIGS, TEMPLATE_META, getTemplateForResume, templateDesign } from './registry'
import { parseResumeJson, reissueResume } from './service'
import { useResumeStore } from './store'
import { SyncDialog } from './SyncDialog'
import { Toaster } from './Toaster'
import { toast } from './toast'
import { ConfirmModal, Modal } from './ui'
import type { ResumeData } from './types'

function seedResume(seed: ResumeSeed, templateId: string): ResumeData {
  const template = getTemplateForResume(templateId)
  return {
    ...structuredClone(seed),
    id: 'preview',
    createdAt: '',
    updatedAt: '',
    templateId: template.id,
    globalSettings: {
      ...DEFAULT_GLOBAL_SETTINGS,
      ...seed.globalSettings,
      ...templateDesign(template)
    },
    basic: { ...seed.basic, layout: template.basic.layout ?? seed.basic.layout }
  }
}

function formatUpdated(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(date)
  } catch {
    return ''
  }
}

/* ------------------------------ 新建简历弹窗 ------------------------------ */

function CreateDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const createResume = useResumeStore((state) => state.createResume)
  const previews = useMemo(
    () => TEMPLATE_CONFIGS.map((template) => ({ template, resume: seedResume(sampleResume, template.id) })),
    []
  )

  const create = (templateId: string | null) => {
    createResume(templateId, { blank: templateId === null })
    onClose()
    toast.success(templateId ? '已从模板创建新简历' : '已创建空白简历')
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="新建简历"
      description="从空白开始，或选一套模板快速起步；进入编辑器后仍可随时切换模板"
      width={1080}
      className="rw-create-modal"
    >
      <div className="rw-create">
        <button type="button" className="rw-create-blank" onClick={() => create(null)}>
          <span className="rw-create-blank-icon">
            <Icon name="FilePlus2" size={26} />
          </span>
          <span className="rw-create-blank-text">
            <b>空白简历</b>
            <small>只保留基本信息章节，从零开始填写</small>
          </span>
          <span className="rw-create-go">
            立即创建 <Icon name="ChevronRight" size={14} />
          </span>
        </button>

        <div className="rw-create-sep">
          <span>从模板开始</span>
        </div>

        <div className="rw-create-grid">
          {previews.map(({ template, resume }) => {
            const meta = TEMPLATE_META[template.id] ?? { name: template.id, description: '' }
            return (
              <button
                key={template.id}
                type="button"
                className="rw-create-tpl"
                title={meta.description}
                onClick={() => create(template.id)}
              >
                <span className="rw-create-thumb">
                  <PaperThumb resume={resume} template={template} />
                </span>
                <span className="rw-create-name">{meta.name}</span>
              </button>
            )
          })}
        </div>
      </div>
    </Modal>
  )
}

/* ------------------------------ 简历卡片 ------------------------------ */

function ResumeCardItem({
  resume,
  onOpen,
  onDuplicate
}: {
  resume: ResumeData
  onOpen: () => void
  onDuplicate: () => void
}) {
  const updateResume = useResumeStore((state) => state.updateResume)
  const deleteResume = useResumeStore((state) => state.deleteResume)
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(resume.title)
  const [confirm, setConfirm] = useState(false)
  const cancelled = useRef(false)

  const template = getTemplateForResume(resume.templateId)
  const templateName = TEMPLATE_META[template.id]?.name ?? template.id
  const updated = formatUpdated(resume.updatedAt)

  const commitRename = () => {
    setRenaming(false)
    if (cancelled.current) {
      cancelled.current = false
      return
    }
    const next = draft.trim()
    if (next && next !== resume.title) updateResume(resume.id, { title: next })
  }

  return (
    <article className="rw-rcard">
      <div className="rw-rcard-thumb">
        <PaperThumb resume={resume} />
        <button type="button" className="rw-rcard-hit" aria-label={`编辑 ${resume.title}`} onClick={onOpen} />
        <div className="rw-rcard-shade" />
        <div className="rw-rcard-meta">
          {renaming ? (
            <input
              className="rw-rcard-rename"
              autoFocus
              value={draft}
              aria-label="简历名称"
              onChange={(event) => {
                cancelled.current = false
                setDraft(event.target.value)
              }}
              onBlur={commitRename}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
                if (event.key === 'Escape') {
                  cancelled.current = true
                  setRenaming(false)
                }
              }}
            />
          ) : (
            <button
              type="button"
              className="rw-rcard-title"
              title="点击重命名"
              onClick={() => {
                setDraft(resume.title)
                setRenaming(true)
              }}
            >
              {resume.title}
            </button>
          )}
          <span className="rw-rcard-sub">
            {templateName}
            {updated ? ` · ${updated}` : ''}
          </span>
        </div>
      </div>
      <div className="rw-rcard-actions">
        <button type="button" className="rw-rcard-action" onClick={onOpen}>
          <Icon name="Pencil" size={13} />
          编辑
        </button>
        <button type="button" className="rw-rcard-action" onClick={onDuplicate}>
          <Icon name="Copy" size={13} />
          复制
        </button>
        <button
          type="button"
          className="rw-rcard-action rw-rcard-action--danger"
          onClick={() => setConfirm(true)}
        >
          <Icon name="Trash" size={13} />
          删除
        </button>
      </div>

      <ConfirmModal
        open={confirm}
        title="删除这份简历？"
        description={`《${resume.title}》将被永久删除，此操作无法撤销。`}
        onCancel={() => setConfirm(false)}
        onConfirm={() => {
          deleteResume(resume)
          setConfirm(false)
          toast.success(`已删除《${resume.title}》`)
        }}
      />
    </article>
  )
}

/* ------------------------------ 内置只读简历卡片 ------------------------------ */

function MyResumeCard({
  resume,
  onOpen,
  onCopy
}: {
  resume: ResumeData
  onOpen: () => void
  onCopy: () => void
}) {
  const template = getTemplateForResume(resume.templateId)
  const templateName = TEMPLATE_META[template.id]?.name ?? template.id
  const subtitle = [resume.basic.name, resume.basic.title].filter(Boolean).join(' · ')

  return (
    <article className="rw-rcard rw-rcard--mine">
      <div className="rw-rcard-thumb">
        <PaperThumb resume={resume} />
        <button type="button" className="rw-rcard-hit" aria-label="查看我的简历" onClick={onOpen} />
        <div className="rw-rcard-shade" />
        <div className="rw-rcard-meta">
          <span className="rw-rcard-titlerow">
            <span className="rw-rcard-title rw-rcard-title--static">{resume.title}</span>
            <span className="rw-rcard-badge">内置 · 只读</span>
          </span>
          <span className="rw-rcard-sub">{subtitle ? `${subtitle} · ${templateName}` : templateName}</span>
        </div>
      </div>
      <div className="rw-rcard-actions">
        <button type="button" className="rw-rcard-action" onClick={onOpen}>
          <Icon name="Eye" size={13} />
          查看
        </button>
        <button type="button" className="rw-rcard-action" onClick={onCopy}>
          <Icon name="Copy" size={13} />
          复制为副本
        </button>
      </div>
    </article>
  )
}

/* ------------------------------ 列表页 ------------------------------ */

function ResumeList() {
  const resumes = useResumeStore((state) => state.resumes)
  const setActiveResume = useResumeStore((state) => state.setActiveResume)
  const closeEditor = useResumeStore((state) => state.closeEditor)
  const duplicateResume = useResumeStore((state) => state.duplicateResume)
  const addResume = useResumeStore((state) => state.addResume)
  const [createOpen, setCreateOpen] = useState(false)
  const [syncOpen, setSyncOpen] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [viewerOpen, setViewerOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const sorted = useMemo(
    () => Object.values(resumes).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [resumes]
  )
  const artA = useMemo(() => seedResume(MY_RESUME, 'classic'), [])
  const artB = useMemo(() => seedResume(MY_RESUME, 'editorial'), [])

  // 内置简历只读：复制成普通简历后进编辑器（addResume 会切换 activeResumeId）
  const copyMine = () => {
    const existing = Object.values(useResumeStore.getState().resumes).map((item) => item.title)
    const copy = createMyResumeCopy(existing)
    addResume(copy)
    setViewerOpen(false)
    toast.success(`已复制为《${copy.title}》，可以直接编辑或导出`)
  }

  const handleImport = async (file: File) => {
    try {
      if (file.size > RESUME_IMPORT_MAX_BYTES) {
        toast.error('文件超过 10 MB，不像是一份简历，已拒绝导入。')
        return
      }
      const resume = reissueResume(parseResumeJson(await file.text()))
      addResume(resume)
      toast.success(`已导入《${resume.title}》`)
    } catch {
      toast.error('文件不是有效的简历 JSON（支持本工坊或工具箱导出的 JSON）')
    }
  }

  return (
    <main className="rw-main">
      <header className="rw-hero">
        <div className="rw-hero-copy">
          <div className="eyebrow">Resume Workshop</div>
          <h1>
            简历工坊<span className="rw-hero-dot">.</span>
          </h1>
          <p>
            可视化编辑，9 套模板，实时 A4 预览，一键导出 PDF / PNG / Markdown。
            所有数据只保存在你的浏览器里，不上传服务器。
          </p>
          <div className="rw-hero-badges">
            <span>
              <Icon name="LayoutTemplate" size={13} />9 套模板
            </span>
            <span>
              <Icon name="ScrollText" size={13} />分页 PDF 导出
            </span>
            <span>
              <Icon name="Database" size={13} />本地存储 · 不上传
            </span>
            <span>
              <Icon name="FolderSync" size={13} />本地文件夹备份
            </span>
            <span>
              <Icon name="Wand" size={13} />AI 润色 · 可选
            </span>
          </div>
          <button type="button" className="rw-hero-mine-btn" onClick={() => setViewerOpen(true)}>
            <Icon name="Eye" size={14} />
            查看我的简历
            <Icon name="ChevronRight" size={13} />
          </button>
        </div>
        <div className="rw-hero-art">
          <div className="rw-hero-paper rw-hero-paper--a">
            <PaperThumb resume={artA} />
            <button
              type="button"
              className="rw-hero-hit"
              aria-label="查看我的简历"
              title="点击查看我的简历"
              onClick={() => setViewerOpen(true)}
            />
          </div>
          <div className="rw-hero-paper rw-hero-paper--b">
            <PaperThumb resume={artB} />
            <button
              type="button"
              className="rw-hero-hit"
              aria-label="查看我的简历"
              title="点击查看我的简历"
              onClick={() => setViewerOpen(true)}
            />
          </div>
        </div>
      </header>

      <section className="rw-list-sec">
        <div className="rw-list-head">
          <div className="rw-list-heading">
            <h2>我的简历</h2>
            {sorted.length > 0 && <span>共 {sorted.length} 份</span>}
          </div>
          <div className="rw-list-actions">
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void handleImport(file)
                event.target.value = ''
              }}
            />
            <button type="button" className="rw-btn rw-btn-ghost rw-btn-sm" onClick={() => fileRef.current?.click()}>
              <Icon name="Upload" size={14} />
              导入 JSON
            </button>
            <button type="button" className="rw-btn rw-btn-ghost rw-btn-sm" onClick={() => setSyncOpen(true)}>
              <Icon name="FolderSync" size={14} />
              本地备份
            </button>
            <button
              type="button"
              className="rw-btn rw-btn-ghost rw-btn-sm"
              title="配置 AI 服务商（可选，用于富文本 AI 润色）"
              onClick={() => setAiOpen(true)}
            >
              <Icon name="Settings" size={14} />
              AI 设置
            </button>
            <button type="button" className="rw-btn rw-btn-primary rw-btn-sm" onClick={() => setCreateOpen(true)}>
              <Icon name="Plus" size={14} />
              新建简历
            </button>
          </div>
        </div>

        <div className="rw-list-grid">
          <button type="button" className="rw-new-card" onClick={() => setCreateOpen(true)}>
            <span className="rw-new-icon">
              <Icon name="Plus" size={26} />
            </span>
            <span className="rw-new-title">新建简历</span>
            <span className="rw-new-desc">从空白开始，或从 9 套模板中挑选</span>
          </button>

          <MyResumeCard resume={MY_RESUME} onOpen={() => setViewerOpen(true)} onCopy={copyMine} />

          {sorted.map((resume) => (
            <ResumeCardItem
              key={resume.id}
              resume={resume}
              onOpen={() => setActiveResume(resume.id)}
              onDuplicate={() => {
                const id = duplicateResume(resume.id)
                if (id) {
                  const copy = useResumeStore.getState().resumes[id]
                  if (copy) {
                    toast.success(`已复制为《${copy.title}》`)
                    closeEditor()
                  }
                }
              }}
            />
          ))}
        </div>
      </section>

      <CreateDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      <SyncDialog open={syncOpen} onClose={() => setSyncOpen(false)} />
      <AIConfigDialog open={aiOpen} onClose={() => setAiOpen(false)} />
      <MyResumeDialog open={viewerOpen} onClose={() => setViewerOpen(false)} onCopy={copyMine} />
    </main>
  )
}

/** 简历工坊根组件：无打开中的简历时显示列表页，否则进入编辑器 */
export default function ResumeWorkshop() {
  const activeResumeId = useResumeStore((state) => state.activeResumeId)
  const activeResume = useResumeStore((state) => state.activeResume)

  return (
    <div className="rw">
      {activeResumeId && activeResume ? <Editor /> : <ResumeList />}
      <Toaster />
    </div>
  )
}
