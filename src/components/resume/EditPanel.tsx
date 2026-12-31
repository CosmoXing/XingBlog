import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { BasicPanel } from './BasicPanel'
import { CertificatesPanel } from './CertificatesPanel'
import { MonthRangeField, TextField } from './FormFields'
import { Icon } from './icons'
import { ItemPanel } from './ItemPanel'
import { RichEditor } from './RichEditor'
import type { RailMode } from './Rail'
import {
  createDefaultCustomItem,
  createDefaultEducation,
  createDefaultExperience,
  createDefaultProject,
  joinDateRange,
  splitDateRange
} from './service'
import { useResumeStore } from './store'
import { StylePanel } from './StylePanel'
import { TemplatePanel } from './TemplatePanel'
import { ConfirmModal } from './ui'
import type { CustomItem, Education, Experience, MenuSection, Project } from './types'

function isItemListSection(sectionId: string): boolean {
  return (
    sectionId === 'experience' ||
    sectionId === 'education' ||
    sectionId === 'projects' ||
    sectionId.startsWith('custom')
  )
}

function SectionTitleEditor({ section, locked }: { section: MenuSection; locked: boolean }) {
  const resume = useResumeStore((state) => state.activeResume)
  const updateMenuSections = useResumeStore((state) => state.updateMenuSections)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')

  const commit = () => {
    setEditing(false)
    const next = draft.trim()
    if (!next || next === section.title || !resume) return
    updateMenuSections(
      resume.menuSections.map((item) => (item.id === section.id ? { ...item, title: next } : item))
    )
  }

  return (
    <div className="rw-edit-title-wrap">
      <span className="rw-edit-sec-icon">
        <Icon name={section.icon} size={16} />
      </span>
      {editing ? (
        <input
          className="rw-input rw-input-sm"
          autoFocus
          value={draft}
          aria-label="重命名章节"
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
            if (event.key === 'Escape') setEditing(false)
          }}
        />
      ) : (
        <h2 className={`rw-edit-title${locked ? ' is-locked' : ''}`}>{section.title}</h2>
      )}
      {!locked && !editing && (
        <button
          type="button"
          className="rw-icon-btn rw-icon-btn-sm"
          title="重命名章节"
          aria-label="重命名章节"
          onClick={() => {
            setDraft(section.title)
            setEditing(true)
          }}
        >
          <Icon name="Pencil" size={14} />
        </button>
      )}
    </div>
  )
}

function RichContentPanel({ field, placeholder }: { field: 'skillContent' | 'selfEvaluationContent'; placeholder: string }) {
  const resume = useResumeStore((state) => state.activeResume)
  const updateSkillContent = useResumeStore((state) => state.updateSkillContent)
  const updateSelfEvaluationContent = useResumeStore((state) => state.updateSelfEvaluationContent)
  if (!resume) return null
  return (
    <RichEditor
      value={resume[field]}
      onChange={field === 'skillContent' ? updateSkillContent : updateSelfEvaluationContent}
      placeholder={placeholder}
      minHeight={260}
    />
  )
}

function ExperiencePanel() {
  const resume = useResumeStore((state) => state.activeResume)
  const updateExperienceBatch = useResumeStore((state) => state.updateExperienceBatch)
  if (!resume) return null
  return (
    <ItemPanel<Experience>
      items={resume.experience}
      onChange={updateExperienceBatch}
      addLabel="添加一段工作经历"
      emptyLabel="还没有工作经历，点击下方按钮添加"
      onCreate={createDefaultExperience}
      summary={(item) => [item.position, item.company].filter(Boolean).join(' · ')}
      editor={(item, patch) => (
        <div className="rw-form-stack">
          <TextField label="公司" value={item.company} placeholder="公司名称" onChange={(value) => patch({ company: value })} />
          <TextField label="职位" value={item.position} placeholder="担任职位" onChange={(value) => patch({ position: value })} />
          <MonthRangeField
            label="起止时间"
            value={item.date}
            onChange={(value) => patch({ date: value })}
          />
          <div className="rw-form-row">
            <span className="rw-field-name">工作描述</span>
            <RichEditor
              value={item.details}
              onChange={(value) => patch({ details: value })}
              placeholder="用一行一条列出你的职责与产出"
              minHeight={130}
            />
          </div>
        </div>
      )}
    />
  )
}

function EducationPanel() {
  const resume = useResumeStore((state) => state.activeResume)
  const updateEducationBatch = useResumeStore((state) => state.updateEducationBatch)
  if (!resume) return null
  return (
    <ItemPanel<Education>
      items={resume.education}
      onChange={updateEducationBatch}
      addLabel="添加一段教育经历"
      emptyLabel="还没有教育经历，点击下方按钮添加"
      onCreate={createDefaultEducation}
      summary={(item) => [item.school, item.major].filter(Boolean).join(' · ')}
      editor={(item, patch) => (
        <div className="rw-form-stack">
          <TextField label="学校" value={item.school} placeholder="学校名称" onChange={(value) => patch({ school: value })} />
          <div className="rw-form-grid2">
            <TextField label="专业" value={item.major} placeholder="专业" onChange={(value) => patch({ major: value })} />
            <TextField label="学位" value={item.degree} placeholder="本科 / 硕士…" onChange={(value) => patch({ degree: value })} />
          </div>
          <MonthRangeField
            label="起止时间"
            value={joinDateRange(item.startDate, item.endDate)}
            onChange={(value) => {
              const { start, end } = splitDateRange(value)
              patch({ startDate: start, endDate: end })
            }}
          />
          <TextField label="GPA / 成绩" value={item.gpa ?? ''} placeholder="选填，如 3.8/4.0" onChange={(value) => patch({ gpa: value })} />
          <div className="rw-form-row">
            <span className="rw-field-name">描述</span>
            <RichEditor
              value={item.description ?? ''}
              onChange={(value) => patch({ description: value })}
              placeholder="主修课程、荣誉奖项、社团经历…"
              minHeight={110}
            />
          </div>
        </div>
      )}
    />
  )
}

function ProjectPanel() {
  const resume = useResumeStore((state) => state.activeResume)
  const updateProjectsBatch = useResumeStore((state) => state.updateProjectsBatch)
  if (!resume) return null
  return (
    <ItemPanel<Project>
      items={resume.projects}
      onChange={updateProjectsBatch}
      addLabel="添加一个项目"
      emptyLabel="还没有项目经历，点击下方按钮添加"
      onCreate={createDefaultProject}
      summary={(item) => [item.name, item.role].filter(Boolean).join(' · ')}
      editor={(item, patch) => (
        <div className="rw-form-stack">
          <TextField label="项目名称" value={item.name} placeholder="项目名称" onChange={(value) => patch({ name: value })} />
          <TextField label="担任角色" value={item.role} placeholder="如 独立开发 / 前端负责人" onChange={(value) => patch({ role: value })} />
          <MonthRangeField label="起止时间" value={item.date} onChange={(value) => patch({ date: value })} />
          <div className="rw-form-row">
            <span className="rw-field-name">项目描述</span>
            <RichEditor
              value={item.description}
              onChange={(value) => patch({ description: value })}
              placeholder="项目背景、你的工作与可量化的结果"
              minHeight={130}
            />
          </div>
          <div className="rw-form-grid2">
            <TextField label="项目链接" value={item.link ?? ''} placeholder="https://" onChange={(value) => patch({ link: value })} />
            <TextField label="链接显示文字" value={item.linkLabel ?? ''} placeholder="选填" onChange={(value) => patch({ linkLabel: value })} />
          </div>
        </div>
      )}
    />
  )
}

function CustomSectionPanel({ sectionId }: { sectionId: string }) {
  const resume = useResumeStore((state) => state.activeResume)
  const updateCustomData = useResumeStore((state) => state.updateCustomData)
  if (!resume) return null
  return (
    <ItemPanel<CustomItem>
      items={resume.customData[sectionId] ?? []}
      onChange={(items) => updateCustomData(sectionId, items)}
      addLabel="添加一条"
      emptyLabel="还没有内容，点击下方按钮添加"
      onCreate={() => createDefaultCustomItem('')}
      summary={(item) => [item.title, item.subtitle].filter(Boolean).join(' · ')}
      editor={(item, patch) => (
        <div className="rw-form-stack">
          <TextField label="标题" value={item.title} placeholder="标题" onChange={(value) => patch({ title: value })} />
          <TextField label="副标题" value={item.subtitle} placeholder="副标题 / 角色" onChange={(value) => patch({ subtitle: value })} />
          <MonthRangeField label="起止时间" value={item.dateRange} onChange={(value) => patch({ dateRange: value })} />
          <div className="rw-form-row">
            <span className="rw-field-name">描述</span>
            <RichEditor
              value={item.description}
              onChange={(value) => patch({ description: value })}
              placeholder="描述这段经历…"
              minHeight={110}
            />
          </div>
        </div>
      )}
    />
  )
}

/** 中栏：操作栏第一层决定这里铺内容表单、样式全集还是模板九宫格 */
export function EditPanel({ mode }: { mode: RailMode }) {
  const resume = useResumeStore((state) => state.activeResume)
  const toggleSectionVisibility = useResumeStore((state) => state.toggleSectionVisibility)
  const updateMenuSections = useResumeStore((state) => state.updateMenuSections)
  const setActiveSection = useResumeStore((state) => state.setActiveSection)
  const removeCustomData = useResumeStore((state) => state.removeCustomData)
  const updateExperienceBatch = useResumeStore((state) => state.updateExperienceBatch)
  const updateEducationBatch = useResumeStore((state) => state.updateEducationBatch)
  const updateProjectsBatch = useResumeStore((state) => state.updateProjectsBatch)
  const updateCustomData = useResumeStore((state) => state.updateCustomData)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const activeIdForScroll = resume?.activeSection ?? ''

  // 切换工作区或章节时回到面板顶部，避免沿用上一屏的滚动位置
  useEffect(() => {
    panelRef.current?.scrollTo({ top: 0 })
  }, [mode, activeIdForScroll])

  if (!resume) return null

  const section =
    resume.menuSections.find((item) => item.id === resume.activeSection) ?? resume.menuSections[0]
  const activeId = section?.id ?? 'basic'
  const locked = activeId === 'basic'
  const hidden = section?.enabled === false
  const canAddItem = isItemListSection(activeId)

  const addSectionItem = () => {
    if (activeId === 'experience') updateExperienceBatch([...resume.experience, createDefaultExperience()])
    else if (activeId === 'education') updateEducationBatch([...resume.education, createDefaultEducation()])
    else if (activeId === 'projects') updateProjectsBatch([...resume.projects, createDefaultProject()])
    else if (activeId.startsWith('custom')) {
      updateCustomData(activeId, [...(resume.customData[activeId] ?? []), createDefaultCustomItem('')])
    }
  }

  const removeSection = () => {
    const index = resume.menuSections.findIndex((item) => item.id === activeId)
    const remaining = resume.menuSections.filter((item) => item.id !== activeId)
    const fallback = resume.menuSections[index - 1] ?? remaining[0]
    updateMenuSections(remaining)
    if (activeId.startsWith('custom')) removeCustomData(activeId)
    if (fallback) setActiveSection(fallback.id)
  }

  let body: ReactNode
  if (mode === 'style') body = <StylePanel />
  else if (mode === 'template') body = <TemplatePanel />
  else {
    switch (activeId) {
      case 'basic':
        body = <BasicPanel />
        break
      case 'skills':
        body = <RichContentPanel field="skillContent" placeholder="列出你的专业技能，例如：熟悉 React / TypeScript，了解 Node.js…" />
        break
      case 'selfEvaluation':
        body = <RichContentPanel field="selfEvaluationContent" placeholder="一段简要的自我评价" />
        break
      case 'experience':
        body = <ExperiencePanel key={activeId} />
        break
      case 'education':
        body = <EducationPanel key={activeId} />
        break
      case 'projects':
        body = <ProjectPanel key={activeId} />
        break
      case 'certificates':
        body = <CertificatesPanel />
        break
      default:
        body = activeId.startsWith('custom') ? (
          <CustomSectionPanel key={activeId} sectionId={activeId} />
        ) : (
          <p className="rw-empty-hint">未支持的章节</p>
        )
    }
  }

  return (
    <div className="rw-edit-panel" ref={panelRef}>
      <div className="rw-edit-card">
        <div className="rw-edit-head">
          {mode === 'content' && section ? (
            <SectionTitleEditor key={activeId} section={section} locked={locked} />
          ) : (
            <h2 className="rw-edit-title">{mode === 'style' ? '样式' : '模板'}</h2>
          )}
          {mode === 'content' && section && (
            <div className="rw-edit-actions">
              <button
                type="button"
                className="rw-icon-btn rw-icon-btn-sm"
                title={hidden ? '在简历中显示' : '在简历中隐藏'}
                aria-label={hidden ? '在简历中显示' : '在简历中隐藏'}
                onClick={() => toggleSectionVisibility(activeId)}
              >
                <Icon name={hidden ? 'EyeOff' : 'Eye'} size={16} />
              </button>
              {canAddItem && (
                <button type="button" className="rw-btn rw-btn-outline rw-btn-sm" onClick={addSectionItem}>
                  <Icon name="Plus" size={13} />
                  添加一条
                </button>
              )}
              {!locked && (
                <button
                  type="button"
                  className="rw-icon-btn rw-icon-btn-sm rw-icon-btn--danger"
                  title="删除章节"
                  aria-label="删除章节"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Icon name="Trash" size={16} />
                </button>
              )}
            </div>
          )}
        </div>
        <div className="rw-edit-body">{body}</div>
      </div>

      <ConfirmModal
        open={confirmDelete}
        title={`删除「${section?.title ?? ''}」？`}
        description="该章节及其内容会从简历中移除，可用「撤销」恢复。"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          removeSection()
          setConfirmDelete(false)
        }}
      />
    </div>
  )
}
