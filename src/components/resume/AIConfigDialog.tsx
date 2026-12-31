import { useEffect, useState } from 'react'

import {
  DEFAULT_AI_BASE_URL,
  clearAIConfig,
  loadAIConfig,
  saveAIConfig
} from './ai'
import { Icon } from './icons'
import { toast } from './toast'
import { Modal } from './ui'

/** AI 服务商配置：OpenAI 兼容接口（Base URL + API Key + 模型名） */
export function AIConfigDialog({
  open,
  onClose,
  onSaved
}: {
  open: boolean
  onClose: () => void
  onSaved?: () => void
}) {
  const [baseUrl, setBaseUrl] = useState(DEFAULT_AI_BASE_URL)
  const [apiKey, setApiKey] = useState('')
  const [model, setModel] = useState('')
  const [configured, setConfigured] = useState(false)

  useEffect(() => {
    if (!open) return
    const config = loadAIConfig()
    setConfigured(Boolean(config))
    setBaseUrl(config?.baseUrl ?? DEFAULT_AI_BASE_URL)
    setApiKey(config?.apiKey ?? '')
    setModel(config?.model ?? '')
  }, [open])

  const save = () => {
    if (!baseUrl.trim() || !model.trim()) {
      toast.error('请填写 Base URL 与模型名称')
      return
    }
    saveAIConfig({ baseUrl: baseUrl.trim(), apiKey: apiKey.trim(), model: model.trim() })
    toast.success('已保存 AI 配置')
    setConfigured(true)
    onSaved?.()
    onClose()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="AI 服务商（可选）"
      description="配置 OpenAI 兼容接口后，可在富文本编辑器里使用 AI 润色。Key 只保存在本机浏览器，请求由浏览器直连你填写的服务商，不经过本站服务器。"
      width={520}
      footer={
        <>
          {configured && (
            <button
              type="button"
              className="rw-btn rw-btn-danger-ghost"
              onClick={() => {
                clearAIConfig()
                setConfigured(false)
                setApiKey('')
                setModel('')
                toast.info('已清除 AI 配置')
                onSaved?.()
              }}
            >
              清除配置
            </button>
          )}
          <button type="button" className="rw-btn rw-btn-ghost" onClick={onClose}>
            取消
          </button>
          <button type="button" className="rw-btn rw-btn-primary" onClick={save}>
            <Icon name="Check" size={14} />
            保存配置
          </button>
        </>
      }
    >
      <div className="rw-ai-form">
        <label className="rw-form-row">
          <span className="rw-field-name">Base URL</span>
          <input
            className="rw-input"
            value={baseUrl}
            placeholder="https://api.openai.com/v1"
            onChange={(event) => setBaseUrl(event.target.value)}
            autoComplete="off"
          />
        </label>
        <label className="rw-form-row">
          <span className="rw-field-name">API Key</span>
          <input
            className="rw-input"
            type="password"
            value={apiKey}
            placeholder="sk-…"
            onChange={(event) => setApiKey(event.target.value)}
            autoComplete="off"
          />
        </label>
        <label className="rw-form-row">
          <span className="rw-field-name">模型名称</span>
          <input
            className="rw-input"
            value={model}
            placeholder="例如 gpt-4o-mini / deepseek-chat / qwen-plus"
            onChange={(event) => setModel(event.target.value)}
            autoComplete="off"
          />
        </label>
        <p className="rw-ai-note">
          支持任何 OpenAI 兼容的 <code>/chat/completions</code> 接口（OpenAI、DeepSeek、通义千问、Moonshot 等）。
          服务商需要允许浏览器跨域请求（CORS）；本站不代理、不存储、不中转你的 Key 与简历内容。
        </p>
      </div>
    </Modal>
  )
}
