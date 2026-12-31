import { useEffect, useRef, useState } from 'react'

import { A4_HEIGHT_PX, A4_WIDTH_PX, DEFAULT_FONT_FAMILY } from './constants'
import { getTemplateForResume, templateDesign } from './registry'
import { ResumeDocument } from './ResumeDocument'
import type { ResumeData, ResumeTemplate } from './types'

/** 把当前简历套进另一个模板的设计参数，用于模板墙的实时缩略图 */
export function previewForTemplate(resume: ResumeData, template: ResumeTemplate): ResumeData {
  return {
    ...resume,
    templateId: template.id,
    globalSettings: { ...resume.globalSettings, ...templateDesign(template) },
    basic: { ...resume.basic, layout: template.basic.layout ?? resume.basic.layout }
  }
}

/** 按容器宽度等比缩放的 A4 缩略图（真渲染，不是截图） */
export function PaperThumb({
  resume,
  template,
  className
}: {
  resume: ResumeData
  template?: ResumeTemplate
  className?: string
}) {
  const hostRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)

  useEffect(() => {
    const node = hostRef.current
    if (!node) return
    const update = () => {
      const width = node.clientWidth
      if (width > 0) setScale(width / A4_WIDTH_PX)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const tpl = template ?? getTemplateForResume(resume.templateId)
  const settings = resume.globalSettings

  return (
    <div ref={hostRef} className={`rw-thumb${className ? ` ${className}` : ''}`}>
      {scale > 0 && (
        <div
          className="rw-paper rw-thumb-paper"
          style={{
            width: `${A4_WIDTH_PX}px`,
            height: `${A4_HEIGHT_PX}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            padding: `${settings.pagePadding ?? 0}px`,
            fontFamily: settings.fontFamily || DEFAULT_FONT_FAMILY,
            color: tpl.colorScheme.text,
            backgroundColor: tpl.colorScheme.background
          }}
        >
          <ResumeDocument data={resume} template={tpl} />
        </div>
      )}
    </div>
  )
}
