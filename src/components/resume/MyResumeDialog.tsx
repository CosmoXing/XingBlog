import { useEffect, useRef, useState } from 'react'

import { A4_HEIGHT_PX, A4_WIDTH_PX, DEFAULT_FONT_FAMILY } from './constants'
import { printPaper } from './export/print'
import { Icon } from './icons'
import { MY_RESUME } from './my-resume'
import { TEMPLATE_META, getTemplateForResume } from './registry'
import { ResumeDocument } from './ResumeDocument'
import { toast } from './toast'
import { Modal } from './ui'

const PAPER_ID = 'my-resume-paper'

/**
 * 「我的简历」只读预览弹窗：按 A4 等比展示内置简历，可打印 / 存 PDF，
 * 想修改就「复制为副本」，在副本上自由编辑，内置版本保持不变。
 */
export function MyResumeDialog({
  open,
  onClose,
  onCopy
}: {
  open: boolean
  onClose: () => void
  onCopy: () => void
}) {
  const template = getTemplateForResume(MY_RESUME.templateId)
  const settings = MY_RESUME.globalSettings
  const templateName = TEMPLATE_META[template.id]?.name ?? template.id
  const subtitle = [MY_RESUME.basic.name, MY_RESUME.basic.title, templateName].filter(Boolean).join(' · ')

  const scrollRef = useRef<HTMLDivElement>(null)
  const paperRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  const [paperHeight, setPaperHeight] = useState(A4_HEIGHT_PX)
  const [printing, setPrinting] = useState(false)

  useEffect(() => {
    if (!open) return
    const host = scrollRef.current
    const paper = paperRef.current
    if (!host || !paper) return

    const updateScale = () => {
      const width = host.clientWidth
      if (width <= 0) return
      const next = Math.min(1, width / A4_WIDTH_PX)
      setScale((previous) => (Math.abs(previous - next) < 0.001 ? previous : next))
    }
    const updateHeight = () => {
      const height = paper.offsetHeight
      if (height > 0) setPaperHeight((previous) => (previous === height ? previous : height))
    }
    const sync = () => {
      updateScale()
      updateHeight()
    }

    sync()
    const observer = new ResizeObserver(sync)
    observer.observe(host)
    observer.observe(paper)
    return () => observer.disconnect()
  }, [open])

  // 每次打开时把预览滚回顶部
  useEffect(() => {
    if (open && scrollRef.current) scrollRef.current.scrollTop = 0
  }, [open])

  const handlePrint = async () => {
    if (printing) return
    setPrinting(true)
    try {
      await printPaper(MY_RESUME.title, settings.fontFamily || DEFAULT_FONT_FAMILY, PAPER_ID)
    } catch (error) {
      toast.error((error as Error)?.message || '打印准备失败，请稍后重试')
    } finally {
      setPrinting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="我的简历"
      description={subtitle}
      width={960}
      className="rw-mine-modal"
      footer={
        <>
          <span className="rw-mine-note">
            <Icon name="Info" size={13} />
            内置只读版本，不会占用你的简历列表
          </span>
          <button type="button" className="rw-btn rw-btn-ghost" disabled={printing} onClick={() => void handlePrint()}>
            <Icon name="Printer" size={14} />
            {printing ? '准备打印…' : '打印 / 存 PDF'}
          </button>
          <button type="button" className="rw-btn rw-btn-primary" onClick={onCopy}>
            <Icon name="Copy" size={14} />
            复制为副本并编辑
          </button>
        </>
      }
    >
      <div ref={scrollRef} className="rw-mine-scroll">
        <div
          className="rw-mine-stage"
          style={{ width: `${A4_WIDTH_PX * scale}px`, height: `${paperHeight * scale}px` }}
        >
          <div
            ref={paperRef}
            id={PAPER_ID}
            className="rw-paper rw-mine-paper"
            style={{
              width: `${A4_WIDTH_PX}px`,
              minHeight: `${A4_HEIGHT_PX}px`,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              padding: `${settings.pagePadding ?? 0}px`,
              fontFamily: settings.fontFamily || DEFAULT_FONT_FAMILY,
              color: template.colorScheme.text,
              backgroundColor: template.colorScheme.background
            }}
          >
            <ResumeDocument data={MY_RESUME} template={template} />
          </div>
        </div>
      </div>
    </Modal>
  )
}
