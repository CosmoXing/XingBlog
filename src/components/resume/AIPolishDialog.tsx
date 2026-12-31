import { useEffect, useRef, useState } from 'react'

import { chatCompletion, htmlToPlainText, plainTextToHtml } from './ai'
import { Icon } from './icons'
import { toast } from './toast'
import { Modal } from './ui'

const SYSTEM_PROMPT =
  '你是一位资深简历编辑顾问。请在保留事实、数字与专有名词的前提下，润色用户的简历段落，让表达更专业、简洁、有说服力并突出量化结果。不要编造用户未提供的经历或数据。只输出润色后的纯文本：如果原文是分条列表，每条以 "- " 开头；否则按自然段输出。不要输出解释、标题、前言或 Markdown 代码块。'

/** AI 润色弹窗：原文 → 可选的额外要求 → 调用用户配置的服务商 → 应用结果 */
export function AIPolishDialog({
  open,
  onClose,
  value,
  onApply
}: {
  open: boolean
  onClose: () => void
  value: string
  onApply: (html: string) => void
}) {
  const [instructions, setInstructions] = useState('')
  const [originalText, setOriginalText] = useState('')
  const [result, setResult] = useState('')
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [errorMessage, setErrorMessage] = useState('')
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort()
      return
    }
    setInstructions('')
    setResult('')
    setStatus('idle')
    setErrorMessage('')
    setOriginalText(htmlToPlainText(value))
  }, [open, value])

  useEffect(() => () => abortRef.current?.abort(), [])

  const start = async () => {
    if (!originalText.trim()) {
      toast.error('这段内容还是空的，没有可润色的文本。')
      return
    }
    setStatus('loading')
    setErrorMessage('')
    setResult('')
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const { loadAIConfig } = await import('./ai')
      const config = loadAIConfig()
      if (!config) {
        throw new Error('尚未配置可用的 AI 模型，请先填写 Base URL、Key 与模型名称。')
      }
      const content = await chatCompletion(
        config,
        [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: `${instructions.trim() ? `额外要求：${instructions.trim()}\n\n` : ''}需要润色的原文：\n${originalText}`
          }
        ],
        controller.signal
      )
      if (!content) throw new Error('模型返回了空内容，请重试或更换模型')
      setResult(content)
      setStatus('done')
    } catch (error) {
      if ((error as Error)?.name === 'AbortError') return
      setStatus('error')
      setErrorMessage((error as Error)?.message || '润色失败，请检查 AI 配置')
    }
  }

  const apply = () => {
    if (!result.trim()) return
    onApply(plainTextToHtml(result))
    toast.success('已应用润色结果')
    onClose()
  }

  const busy = status === 'loading'

  return (
    <Modal
      open={open}
      onClose={() => {
        abortRef.current?.abort()
        onClose()
      }}
      title="AI 润色"
      description="将把该字段的文本发给你配置的 AI 服务商，返回后可整段替换；可随时停止，不满意可重新生成。"
      width={760}
      footer={
        <>
          <span className="rw-polish-status">
            {status === 'idle' && '确认无误后开始润色'}
            {status === 'loading' && '生成中…'}
            {status === 'done' && '生成完成，确认无误后应用'}
            {status === 'error' && '生成失败'}
          </span>
          <button type="button" className="rw-btn rw-btn-ghost" onClick={onClose}>
            取消
          </button>
          {busy ? (
            <button
              type="button"
              className="rw-btn rw-btn-outline"
              onClick={() => {
                abortRef.current?.abort()
                setStatus('idle')
              }}
            >
              停止生成
            </button>
          ) : (
            <button type="button" className="rw-btn rw-btn-outline" onClick={() => void start()}>
              <Icon name="Wand" size={14} />
              {status === 'done' || status === 'error' ? '重新生成' : '开始润色'}
            </button>
          )}
          <button type="button" className="rw-btn rw-btn-primary" disabled={!result || busy} onClick={apply}>
            <Icon name="Check" size={14} />
            应用内容
          </button>
        </>
      }
    >
      <div className="rw-polish">
        <label className="rw-form-row">
          <span className="rw-field-name">额外要求（选填）</span>
          <input
            className="rw-input"
            value={instructions}
            placeholder="例如：语气更正式、突出量化结果、控制在 3 条以内"
            onChange={(event) => setInstructions(event.target.value)}
            disabled={busy}
          />
        </label>
        <div className="rw-polish-grid">
          <div className="rw-polish-col">
            <span className="rw-field-name">原始内容</span>
            <div className="rw-polish-box">{originalText || '（这段内容还是空的）'}</div>
          </div>
          <div className="rw-polish-col">
            <span className="rw-field-name">润色后</span>
            <div className="rw-polish-box rw-polish-box--out">
              {busy && <span className="rw-polish-loading">正在请求模型，请稍候…</span>}
              {!busy && result && result}
              {!busy && !result && status === 'error' && (
                <span className="rw-polish-error">{errorMessage || '润色失败，请检查 AI 配置后重试'}</span>
              )}
              {!busy && !result && status !== 'error' && (
                <span className="rw-polish-placeholder">点击「开始润色」后，结果会显示在这里</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </Modal>
  )
}
