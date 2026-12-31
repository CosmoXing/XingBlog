import { Icon } from './icons'
import { PaperThumb, previewForTemplate } from './PaperThumb'
import { TEMPLATE_CONFIGS, TEMPLATE_META, getTemplateForResume } from './registry'
import { useResumeStore } from './store'
import { toast } from './toast'

/** 模板墙：九宫格实时渲染当前简历，点一下即切换 */
export function TemplatePanel() {
  const resume = useResumeStore((state) => state.activeResume)
  const setTemplate = useResumeStore((state) => state.setTemplate)

  if (!resume) return null
  const currentId = getTemplateForResume(resume.templateId).id

  return (
    <div className="rw-template-panel">
      <p className="rw-panel-hint">
        共 {TEMPLATE_CONFIGS.length} 套模板，点击即可切换。切换会应用该模板的主题色与三档间距，可在「样式」里继续微调。
      </p>
      <div className="rw-template-grid">
        {TEMPLATE_CONFIGS.map((template) => {
          const active = template.id === currentId
          const meta = TEMPLATE_META[template.id] ?? { name: template.id, description: '' }
          const preview = previewForTemplate(resume, template)
          return (
            <button
              key={template.id}
              type="button"
              className={`rw-template-card${active ? ' is-active' : ''}`}
              title={meta.description}
              aria-pressed={active}
              onClick={() => {
                if (active) return
                setTemplate(template.id)
                toast.success(`已切换到「${meta.name}」`)
              }}
            >
              <span className="rw-template-thumb">
                <PaperThumb resume={preview} template={template} />
                {active && (
                  <span className="rw-template-check">
                    <Icon name="Check" size={18} />
                  </span>
                )}
              </span>
              <span className="rw-template-name">{meta.name}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
