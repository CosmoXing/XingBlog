import { useEffect, useMemo, useRef, useState } from 'react'

import { A4_HEIGHT_PX, A4_WIDTH_PX, DEFAULT_FONT_FAMILY } from './constants'
import { Icon } from './icons'
import { measureLineBottoms } from './page-break'
import { getTemplateForResume } from './registry'
import { ResumeDocument } from './ResumeDocument'
import { a4ContentHeight, pageBreakOffsets, snapBreakOffsets } from './service'
import { useResumeStore } from './store'
import { toast } from './toast'

const MEASURE_THROTTLE_MS = 100
const PERCENT_RANGE = { min: 40, max: 200, step: 10 }
const MIN_ONE_PAGE_SCALE = 0.9

function sameNumbers(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index])
}

function ZoomInput({
  percent,
  onCommit
}: {
  percent: number
  onCommit: (value: number) => void
}) {
  const [draft, setDraft] = useState(String(percent))
  useEffect(() => setDraft(String(percent)), [percent])

  const commit = () => {
    const value = Number(draft)
    if (draft.trim() === '' || !Number.isFinite(value)) {
      setDraft(String(percent))
      return
    }
    const clamped = Math.min(PERCENT_RANGE.max, Math.max(PERCENT_RANGE.min, Math.round(value)))
    setDraft(String(clamped))
    onCommit(clamped)
  }

  return (
    <input
      className="rw-zoom-input"
      type="text"
      inputMode="numeric"
      value={draft}
      aria-label="预览缩放比例"
      onChange={(event) => setDraft(event.target.value.replace(/[^\d]/g, ''))}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          commit()
          event.currentTarget.blur()
        }
        if (event.key === 'Escape') {
          setDraft(String(percent))
          event.currentTarget.blur()
        }
      }}
    />
  )
}

/**
 * A4 纸张实时预览：缩放、分页参考线、自动一页纸。
 * #resume-preview 是导出与打印抓取的目标节点，始终挂载。
 */
export function PreviewPane({ onPickSection }: { onPickSection?: () => void }) {
  const resume = useResumeStore((state) => state.activeResume)
  const setActiveSection = useResumeStore((state) => state.setActiveSection)
  const scrollRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const paperRef = useRef<HTMLDivElement>(null)
  const [contentHeight, setContentHeight] = useState(0)
  const [lineBottoms, setLineBottoms] = useState<number[]>([])
  const [percent, setPercent] = useState(90)
  const [paperSize, setPaperSize] = useState({ width: A4_WIDTH_PX, height: A4_HEIGHT_PX })
  const zoomedRef = useRef(false)
  const pagePaddingRef = useRef(resume?.globalSettings.pagePadding ?? 0)
  pagePaddingRef.current = resume?.globalSettings.pagePadding ?? 0

  // 默认缩放：让 A4 适应预览区宽度（取整到 10%）
  useEffect(() => {
    const node = scrollRef.current
    if (!node) return
    const fit = () => {
      if (zoomedRef.current) return
      const width = node.clientWidth
      if (width <= 0) return
      const fitPercent = Math.floor(((width - 48) / A4_WIDTH_PX) * 100 / 10) * 10
      setPercent(Math.min(100, Math.max(40, fitPercent)))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const node = paperRef.current
    if (!node) return
    const measure = () => {
      const width = node.offsetWidth
      const height = node.offsetHeight
      if (width > 0 && height > 0) {
        setPaperSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }))
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const measure = () => {
    const node = contentRef.current
    if (!node) return
    let height = node.clientHeight
    // 用最后一个章节块的真实底边估算内容高度：纸张容器与两栏模板表格都有 min-height，
    // 直接量容器高度会把「空白撑满的一页」误判成内容溢出，从而多画一条分页线。
    const doc = node.querySelector<HTMLElement>(':scope > .rw-doc')
    if (doc) {
      const nodeRect = node.getBoundingClientRect()
      const rendered = node.offsetWidth ? nodeRect.width / node.offsetWidth : 0
      if (rendered > 0) {
        let bottom = 0
        for (const el of Array.from(doc.querySelectorAll<HTMLElement>('[data-resume-section-id]'))) {
          const rect = el.getBoundingClientRect()
          if (rect.height <= 0) continue
          const candidate = (rect.bottom - nodeRect.top) / rendered
          if (candidate > bottom) bottom = candidate
        }
        if (bottom > 0) height = Math.ceil(bottom + pagePaddingRef.current)
      }
    }
    if (height > 0) setContentHeight((previous) => (height === previous ? previous : height))
    const bottoms = measureLineBottoms(node)
    setLineBottoms((previous) => (sameNumbers(previous, bottoms) ? previous : bottoms))
  }
  const measureRef = useRef(measure)
  measureRef.current = measure

  useEffect(() => {
    const node = contentRef.current
    if (!node) return
    let lastRun = 0
    let frame = 0
    let timer: ReturnType<typeof setTimeout> | null = null
    const schedule = () => {
      const now = Date.now()
      if (now - lastRun < MEASURE_THROTTLE_MS) {
        if (!timer) {
          timer = setTimeout(() => {
            timer = null
            schedule()
          }, MEASURE_THROTTLE_MS)
        }
        return
      }
      lastRun = now
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => measureRef.current())
    }

    const mutations = new MutationObserver(schedule)
    mutations.observe(node, { childList: true, subtree: true, attributes: true, characterData: true })
    const resizes = new ResizeObserver(schedule)
    resizes.observe(node)
    measureRef.current()

    return () => {
      cancelAnimationFrame(frame)
      if (timer) clearTimeout(timer)
      mutations.disconnect()
      resizes.disconnect()
    }
  }, [])

  useEffect(() => {
    if (!resume) return
    const timer = setTimeout(() => measureRef.current(), 300)
    return () => clearTimeout(timer)
  }, [resume])

  const template = useMemo(() => getTemplateForResume(resume?.templateId), [resume?.templateId])
  const pagePadding = resume?.globalSettings.pagePadding ?? 0

  const auto = useMemo(() => {
    const enabled = resume?.globalSettings.autoOnePage ?? false
    if (!enabled || contentHeight <= 0) return { scaleFactor: 1, isScaled: false, cannotFit: false }
    const available = a4ContentHeight(pagePadding)
    const actual = contentHeight - pagePadding * 2
    if (available <= 0 || actual <= available) return { scaleFactor: 1, isScaled: false, cannotFit: false }
    const ideal = available / actual
    if (ideal >= MIN_ONE_PAGE_SCALE) return { scaleFactor: ideal, isScaled: true, cannotFit: false }
    return { scaleFactor: MIN_ONE_PAGE_SCALE, isScaled: true, cannotFit: true }
  }, [contentHeight, pagePadding, resume?.globalSettings.autoOnePage])

  useEffect(() => {
    if (auto.cannotFit) toast.warning('内容过多，已缩到最小仍无法放进一页', 4000)
  }, [auto.cannotFit])

  const pageBreakLines = useMemo(() => {
    if (!resume || contentHeight <= 0 || !resume.globalSettings.pageBreakLinesVisible) return []
    if (auto.isScaled && !auto.cannotFit) return []

    const scale = auto.isScaled ? auto.scaleFactor : 1
    const perPage = a4ContentHeight(pagePadding) / scale
    return snapBreakOffsets(
      pageBreakOffsets(pagePadding, contentHeight, scale),
      lineBottoms,
      perPage * 0.66
    )
  }, [contentHeight, lineBottoms, pagePadding, auto, resume])

  if (!resume) return null

  const fontFamily = resume.globalSettings.fontFamily || DEFAULT_FONT_FAMILY
  const scale = percent / 100

  const stepPercent = (delta: number) => {
    zoomedRef.current = true
    setPercent((current) => Math.min(PERCENT_RANGE.max, Math.max(PERCENT_RANGE.min, current + delta)))
  }

  return (
    <div className="rw-preview">
      <div ref={scrollRef} className="rw-preview-scroll" style={{ fontFamily }}>
        <div className="rw-preview-stage">
          <div
            className="rw-preview-sizer"
            style={{ width: `${paperSize.width * scale}px`, height: `${paperSize.height * scale}px` }}
          >
            <div
              ref={paperRef}
              className="rw-paper rw-preview-paper"
              style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}
            >
              <div
                ref={contentRef}
                id="resume-preview"
                className="rw-paper-content"
                style={{
                  padding: `${pagePadding}px`,
                  color: template.colorScheme.text,
                  backgroundColor: template.colorScheme.background,
                  ...(auto.isScaled
                    ? {
                        transform: `scale(${auto.scaleFactor})`,
                        transformOrigin: 'top left',
                        width: `${100 / auto.scaleFactor}%`
                      }
                    : {})
                }}
                onClickCapture={(event) => {
                  const target = event.target as HTMLElement | null
                  const section = target?.closest<HTMLElement>('[data-resume-section-id]')
                  const sectionId = section?.dataset.resumeSectionId
                  if (sectionId) {
                    if (sectionId !== resume.activeSection) setActiveSection(sectionId)
                    onPickSection?.()
                  }
                }}
              >
                <ResumeDocument data={resume} template={template} interactive />
                {pageBreakLines.map((top) => (
                  <div key={top} className="rw-page-break-line" style={{ top: `${top}px` }} aria-hidden="true">
                    <span>分页</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="rw-zoom">
        <button
          type="button"
          className="rw-zoom-btn"
          disabled={percent <= PERCENT_RANGE.min}
          aria-label="缩小预览"
          title="缩小预览"
          onClick={() => stepPercent(-PERCENT_RANGE.step)}
        >
          <Icon name="ZoomOut" size={15} />
        </button>
        <ZoomInput
          percent={percent}
          onCommit={(value) => {
            zoomedRef.current = true
            setPercent(value)
          }}
        />
        <span className="rw-zoom-unit">%</span>
        <button
          type="button"
          className="rw-zoom-btn"
          disabled={percent >= PERCENT_RANGE.max}
          aria-label="放大预览"
          title="放大预览"
          onClick={() => stepPercent(PERCENT_RANGE.step)}
        >
          <Icon name="ZoomIn" size={15} />
        </button>
      </div>

      {auto.isScaled && (
        <div className="rw-preview-badge" title="已开启自动一页纸">
          <Icon name="Shrink" size={12} />
          {Math.round(auto.scaleFactor * 100)}%
        </div>
      )}
    </div>
  )
}
