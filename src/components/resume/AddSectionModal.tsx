import { DEFAULT_SECTION_ICONS, DEFAULT_SECTION_TITLES } from './constants'
import { Icon } from './icons'
import { getTemplateForResume } from './registry'
import { nextCustomSectionId } from './service'
import { useResumeStore } from './store'
import { STANDARD_MODULE_IDS } from './types'
import { Modal } from './ui'

/** 「添加章节」：模板的 availableSections 决定能加哪些标准章节，已存在的不再列出 */
export function AddSectionModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const resume = useResumeStore((state) => state.activeResume)
  const updateMenuSections = useResumeStore((state) => state.updateMenuSections)
  const createCustomSection = useResumeStore((state) => state.createCustomSection)
  const setActiveSection = useResumeStore((state) => state.setActiveSection)

  if (!resume) return null
  const template = getTemplateForResume(resume.templateId)
  const allowed = template.availableSections ?? [...STANDARD_MODULE_IDS]
  const existing = new Set(resume.menuSections.map((section) => section.id))
  const addable = STANDARD_MODULE_IDS.filter((id) => allowed.includes(id) && !existing.has(id))

  const addStandard = (id: string) => {
    updateMenuSections([
      ...resume.menuSections,
      {
        id,
        title: DEFAULT_SECTION_TITLES[id] ?? id,
        icon: DEFAULT_SECTION_ICONS[id] ?? 'FileText',
        enabled: true,
        order: resume.menuSections.length
      }
    ])
    setActiveSection(id)
    onClose()
  }

  const addCustom = () => {
    const id = nextCustomSectionId(resume.menuSections)
    createCustomSection({ id, title: '自定义模块', icon: 'Plus', enabled: true, order: resume.menuSections.length })
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="添加章节"
      description="标准章节每个只能用一次；自定义章节可以添加多个，适合竞赛、开源、演讲等板块"
      width={440}
    >
      <div className="rw-add-list">
        {addable.map((id) => (
          <button key={id} type="button" className="rw-add-item" onClick={() => addStandard(id)}>
            <span className="rw-add-icon">
              <Icon name={DEFAULT_SECTION_ICONS[id]} size={16} />
            </span>
            <span className="rw-add-name">{DEFAULT_SECTION_TITLES[id]}</span>
            <Icon name="Plus" size={14} />
          </button>
        ))}
        {addable.length === 0 && <p className="rw-empty-hint">标准章节都已添加，可以新建自定义章节。</p>}
        <div className="rw-add-sep" />
        <button type="button" className="rw-add-item rw-add-item--custom" onClick={addCustom}>
          <span className="rw-add-icon">
            <Icon name="Plus" size={16} />
          </span>
          <span className="rw-add-name">空白自定义章节</span>
          <Icon name="Plus" size={14} />
        </button>
      </div>
    </Modal>
  )
}
