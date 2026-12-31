import { useEffect, useRef, useState } from 'react'

import { AIConfigDialog } from './AIConfigDialog'
import { AIPolishDialog } from './AIPolishDialog'
import { isAIConfigured } from './ai'
import { Icon } from './icons'
import { normalizeRichTextContent } from './service'
import { toast } from './toast'

interface RichEditorProps {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  minHeight?: number
}

type Tool = {
  icon: string
  title: string
  command?: string
  action?: 'color' | 'highlight' | 'link'
}

const TOOLS: Array<Tool | 'sep'> = [
  { icon: 'Bold', title: '加粗', command: 'bold' },
  { icon: 'Italic', title: '斜体', command: 'italic' },
  { icon: 'Underline', title: '下划线', command: 'underline' },
  { icon: 'Strike', title: '删除线', command: 'strikeThrough' },
  'sep',
  { icon: 'List', title: '无序列表', command: 'insertUnorderedList' },
  { icon: 'ListOrdered', title: '有序列表', command: 'insertOrderedList' },
  'sep',
  { icon: 'AlignLeft', title: '左对齐', command: 'justifyLeft' },
  { icon: 'AlignCenter', title: '居中', command: 'justifyCenter' },
  { icon: 'AlignRight', title: '右对齐', command: 'justifyRight' },
  { icon: 'AlignJustify', title: '两端对齐', command: 'justifyFull' },
  'sep',
  { icon: 'Highlighter', title: '文字颜色', action: 'color' },
  { icon: 'Palette', title: '高亮', action: 'highlight' },
  { icon: 'Link', title: '插入链接', action: 'link' },
  { icon: 'Eraser', title: '清除格式', command: 'removeFormat' },
  'sep',
  { icon: 'Undo', title: '撤销', command: 'undo' },
  { icon: 'Redo', title: '重做', command: 'redo' }
]

/**
 * 轻量富文本编辑器：contentEditable + execCommand。
 * 产出 HTML 与工具箱的 Tiptap 版式兼容（p / ul / ol / li / strong / mark / span[style] / a）。
 */
export function RichEditor({ value, onChange, placeholder, minHeight = 110 }: RichEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null)
  const lastEmitted = useRef<string | null>(null)
  const savedRange = useRef<Range | null>(null)
  const colorInputRef = useRef<HTMLInputElement>(null)
  const highlightInputRef = useRef<HTMLInputElement>(null)
  const [configOpen, setConfigOpen] = useState(false)
  const [polishOpen, setPolishOpen] = useState(false)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  useEffect(() => {
    const el = editorRef.current
    if (!el) return
    if (value === lastEmitted.current) return
    const next = value ? normalizeRichTextContent(value) : ''
    if (el.innerHTML !== next) el.innerHTML = next
    lastEmitted.current = next === '' ? '' : value
  }, [value])

  const emit = () => {
    const el = editorRef.current
    if (!el) return
    const empty = !el.textContent?.trim() && !el.querySelector('li, img, hr')
    if (empty) {
      if (el.innerHTML !== '') el.innerHTML = ''
      lastEmitted.current = ''
      onChangeRef.current('')
      return
    }
    const html = el.innerHTML
    lastEmitted.current = html
    onChangeRef.current(html)
  }

  const saveSelection = () => {
    const el = editorRef.current
    const selection = window.getSelection()
    if (!el || !selection || selection.rangeCount === 0) return
    const range = selection.getRangeAt(0)
    if (el.contains(range.commonAncestorContainer)) savedRange.current = range.cloneRange()
  }

  const restoreSelection = () => {
    const selection = window.getSelection()
    if (!selection || !savedRange.current) return
    selection.removeAllRanges()
    selection.addRange(savedRange.current)
  }

  const run = (command: string, arg?: string) => {
    const el = editorRef.current
    if (!el) return
    el.focus()
    try {
      document.execCommand('styleWithCSS', false, 'true')
    } catch {
      /* 某些浏览器不支持该开关，忽略 */
    }
    try {
      document.execCommand(command, false, arg)
    } catch (error) {
      console.warn('[resume-rte] command failed', command, error)
    }
    emit()
  }

  const openColor = (kind: 'color' | 'highlight') => {
    const el = editorRef.current
    if (!el) return
    saveSelection()
    const input = kind === 'color' ? colorInputRef.current : highlightInputRef.current
    input?.click()
  }

  const applyColor = (kind: 'color' | 'highlight', color: string) => {
    const el = editorRef.current
    if (!el) return
    el.focus()
    restoreSelection()
    try {
      document.execCommand('styleWithCSS', false, 'true')
      document.execCommand(kind === 'color' ? 'foreColor' : 'hiliteColor', false, color)
    } catch (error) {
      console.warn('[resume-rte] color failed', error)
    }
    emit()
  }

  const insertLink = () => {
    const el = editorRef.current
    if (!el) return
    saveSelection()
    const url = window.prompt('请输入链接地址（https://…）', 'https://')
    if (!url) return
    el.focus()
    restoreSelection()
    try {
      document.execCommand('createLink', false, url)
    } catch (error) {
      console.warn('[resume-rte] link failed', error)
    }
    emit()
  }

  return (
    <div className="rw-rte">
      <div className="rw-rte-toolbar" role="toolbar" aria-label="富文本工具栏">
        {TOOLS.map((tool, index) =>
          tool === 'sep' ? (
            <span className="rw-rte-sep" key={`sep-${index}`} />
          ) : (
            <button
              key={tool.title}
              type="button"
              className="rw-rte-btn"
              title={tool.title}
              aria-label={tool.title}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                if (tool.action === 'color' || tool.action === 'highlight') openColor(tool.action)
                else if (tool.action === 'link') insertLink()
                else if (tool.command) run(tool.command)
              }}
            >
              <Icon name={tool.icon} size={14} />
            </button>
          )
        )}
        <input
          ref={colorInputRef}
          type="color"
          className="rw-rte-color"
          defaultValue="#0f172a"
          aria-hidden="true"
          tabIndex={-1}
          onChange={(event) => applyColor('color', event.target.value)}
        />
        <input
          ref={highlightInputRef}
          type="color"
          className="rw-rte-color"
          defaultValue="#fde68a"
          aria-hidden="true"
          tabIndex={-1}
          onChange={(event) => applyColor('highlight', event.target.value)}
        />
        <button
          type="button"
          className="rw-rte-ai"
          title="用你配置的 AI 服务商润色这段内容（可选）"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => {
            saveSelection()
            if (!isAIConfigured()) {
              setConfigOpen(true)
              toast.info('请先配置 AI 服务商，配置后即可润色')
              return
            }
            setPolishOpen(true)
          }}
        >
          <Icon name="Wand" size={12} />
          AI 润色
        </button>
      </div>
      <div
        ref={editorRef}
        className="rw-rte-area rw-richtext"
        contentEditable
        suppressContentEditableWarning
        spellCheck={false}
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder ?? '在这里输入内容…'}
        style={{ minHeight }}
        onInput={emit}
        onBlur={() => {
          saveSelection()
          emit()
        }}
        onKeyUp={saveSelection}
        onMouseUp={saveSelection}
      />
      <AIConfigDialog open={configOpen} onClose={() => setConfigOpen(false)} />
      <AIPolishDialog
        open={polishOpen}
        onClose={() => setPolishOpen(false)}
        value={value}
        onApply={(html) => {
          lastEmitted.current = null
          onChangeRef.current(html)
        }}
      />
    </div>
  )
}
