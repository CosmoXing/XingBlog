/**
 * 可选 AI 润色：由用户自行配置 OpenAI 兼容的服务商。
 * Key 只存在本机 localStorage，请求由浏览器直连用户填写的 Base URL，不经过本站服务器。
 */
export type AIConfig = {
  baseUrl: string
  apiKey: string
  model: string
}

export const AI_CONFIG_KEY = 'cosmoxing.resume-workshop.ai'
export const DEFAULT_AI_BASE_URL = 'https://api.openai.com/v1'

export function normalizeBaseUrl(baseUrl: string): string {
  const value = baseUrl.trim().replace(/\/+$/, '')
  if (!value) return ''
  if (/\/chat\/completions$/i.test(value)) return value
  return `${value}/chat/completions`
}

export function loadAIConfig(): AIConfig | null {
  if (typeof localStorage === 'undefined') return null
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AIConfig>
    if (typeof parsed.baseUrl !== 'string' || typeof parsed.model !== 'string') return null
    const config: AIConfig = {
      baseUrl: parsed.baseUrl.trim(),
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey.trim() : '',
      model: parsed.model.trim()
    }
    if (!config.baseUrl || !config.model) return null
    return config
  } catch {
    return null
  }
}

export function saveAIConfig(config: AIConfig): void {
  localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(config))
}

export function clearAIConfig(): void {
  localStorage.removeItem(AI_CONFIG_KEY)
}

export function isAIConfigured(): boolean {
  return Boolean(loadAIConfig())
}

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string }

export async function chatCompletion(
  config: AIConfig,
  messages: ChatMessage[],
  signal?: AbortSignal
): Promise<string> {
  const url = normalizeBaseUrl(config.baseUrl)
  if (!url) throw new Error('请填写 AI 服务商的 Base URL')

  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`

  let response: Response
  try {
    response = await fetch(url, {
      method: 'POST',
      headers,
      signal,
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.4,
        stream: false
      })
    })
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') throw error
    throw new Error('无法连接 AI 服务商：请检查 Base URL、网络或跨域（CORS）设置')
  }

  if (!response.ok) {
    let detail = ''
    try {
      const text = await response.text()
      const parsed = JSON.parse(text) as { error?: { message?: string } }
      detail = parsed.error?.message ?? text.slice(0, 200)
    } catch {
      // 忽略解析失败
    }
    throw new Error(`AI 服务商返回 ${response.status}${detail ? `：${detail}` : ''}`)
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>
  }
  const content = data.choices?.[0]?.message?.content
  if (typeof content === 'string') return content.trim()
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('')
      .trim()
  }
  throw new Error('AI 服务商没有返回内容')
}

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** 富文本 HTML → 供模型阅读的纯文本 */
export function htmlToPlainText(html: string): string {
  if (!html) return ''
  if (!/<[a-z][\s\S]*>/i.test(html)) return html.trim()
  try {
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
    doc.querySelectorAll('br').forEach((br) => br.replaceWith('\n'))
    doc.querySelectorAll('li').forEach((li) => li.append('\n'))
    doc.querySelectorAll('p, div, h1, h2, h3, h4, blockquote').forEach((el) => el.append('\n'))
    return (doc.body.textContent ?? '')
      .replace(/\r/g, '')
      .split('\n')
      .map((line) => line.replace(/\u00a0/g, ' ').trim())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  } catch {
    return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
  }
}

/** 模型返回的纯文本 → 受控 HTML（列表或段落） */
export function plainTextToHtml(text: string): string {
  const lines = text.replace(/\r/g, '').split('\n')
  const parts: string[] = []
  let listType: 'ul' | 'ol' | null = null

  const flushList = () => {
    if (listType) {
      parts.push(`</${listType}>`)
      listType = null
    }
  }
  const openList = (type: 'ul' | 'ol') => {
    if (listType !== type) {
      flushList()
      parts.push(`<${type}>`)
      listType = type
    }
  }

  for (const raw of lines) {
    const line = raw.trim()
    if (!line) {
      flushList()
      continue
    }
    const bullet = /^[-*•·]\s+(.*)$/.exec(line)
    const ordered = /^\d+[.)、]\s*(.*)$/.exec(line)
    const heading = /^#{1,4}\s+(.*)$/.exec(line)

    if (bullet) {
      openList('ul')
      parts.push(`<li>${escapeHtml(bullet[1])}</li>`)
    } else if (ordered) {
      openList('ol')
      parts.push(`<li>${escapeHtml(ordered[1])}</li>`)
    } else if (heading) {
      flushList()
      parts.push(`<p><strong>${escapeHtml(heading[1])}</strong></p>`)
    } else {
      flushList()
      parts.push(`<p>${escapeHtml(line)}</p>`)
    }
  }
  flushList()
  return parts.join('')
}
