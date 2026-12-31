import { useState } from 'react'

import { DEFAULT_FONT_FAMILY } from './constants'
import { downloadText } from './export/download'
import { downloadResumeJson } from './export/json'
import { resumeToMarkdown } from './export/markdown'
import { exportPaperToLongPageImage, exportPaperToLongPagePdf, exportPaperToPagedPdf } from './export/pdf'
import { printPaper } from './export/print'
import { Icon } from './icons'
import { resumeFileName } from './service'
import { useResumeStore } from './store'
import { toast } from './toast'
import { Modal } from './ui'

type ExportKind = 'pagedPdf' | 'pdf' | 'image' | 'print' | 'json' | 'markdown'

const TILES: Array<{ kind: ExportKind; icon: string; label: string; hint: string }> = [
  { kind: 'pagedPdf', icon: 'ScrollText', label: '导出 PDF', hint: '按 A4 逐页切分' },
  { kind: 'pdf', icon: 'FileText', label: '长图 PDF', hint: '整页一张长图' },
  { kind: 'image', icon: 'Image', label: '长图 PNG', hint: '适合插入文档' },
  { kind: 'print', icon: 'Printer', label: '浏览器打印', hint: '文字可选中、可存 PDF' },
  { kind: 'json', icon: 'FileJson', label: '简历数据', hint: '用于备份与再次导入' },
  { kind: 'markdown', icon: 'Sparkles', label: 'Markdown', hint: '纯文本版本' }
]

/** 导出弹窗：六种通道，全部在浏览器本地完成，不上传任何数据 */
export function ExportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const resume = useResumeStore((state) => state.activeResume)
  const [busy, setBusy] = useState<ExportKind | null>(null)

  if (!resume) return null

  const paperOptions = {
    pagePadding: resume.globalSettings.pagePadding ?? 0,
    fontFamily: resume.globalSettings.fontFamily || DEFAULT_FONT_FAMILY
  }

  const run = async (kind: ExportKind) => {
    if (busy) return
    setBusy(kind)
    try {
      if (kind === 'pagedPdf') {
        await exportPaperToPagedPdf(resume.title, paperOptions)
      } else if (kind === 'pdf') {
        await exportPaperToLongPagePdf(resume.title, paperOptions)
      } else if (kind === 'image') {
        await exportPaperToLongPageImage(resume.title, paperOptions)
      } else if (kind === 'print') {
        await printPaper(resume.title, paperOptions.fontFamily)
        onClose()
        return
      } else if (kind === 'json') {
        downloadResumeJson(resume)
      } else {
        downloadText(
          resumeToMarkdown(resume),
          `${resumeFileName(resume.title).replace(/\.json$/, '')}.md`,
          'text/markdown'
        )
      }
      toast.success('导出完成，文件已开始下载')
    } catch (error) {
      console.error('[resume-export] failed', error)
      toast.error('导出失败，请查看控制台')
    } finally {
      setBusy(null)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="导出简历"
      description="全部在本地完成，不会上传任何数据"
      width={560}
    >
      <div className="rw-export-grid">
        {TILES.map((tile) => (
          <button
            key={tile.kind}
            type="button"
            className={`rw-export-tile${busy === tile.kind ? ' is-busy' : ''}`}
            disabled={busy !== null}
            onClick={() => void run(tile.kind)}
          >
            <span className="rw-export-icon">
              <Icon name={busy === tile.kind ? 'Clock' : tile.icon} size={20} />
            </span>
            <span className="rw-export-label">{busy === tile.kind ? '生成中…' : tile.label}</span>
            <span className="rw-export-hint">{tile.hint}</span>
          </button>
        ))}
      </div>
      <p className="rw-export-note">
        PDF 与长图导出会把简历渲染为图片，文字不可选中；需要可复制文字时请使用「浏览器打印」再另存为 PDF。
      </p>
    </Modal>
  )
}
