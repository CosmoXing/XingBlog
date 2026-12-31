/**
 * 简历 → Markdown：把富文本 HTML 转成纯文本 Markdown（不依赖 turndown）。
 */
import { BASIC_FIELD_LABELS } from '../constants'
import type { ResumeData } from '../types'

function inline(node: Node): string {
  if (node.nodeType === 3) {
    return (node.textContent ?? '').replace(/\s+/g, ' ')
  }
  if (node.nodeType !== 1) return ''
  const element = node as HTMLElement
  const tag = element.tagName
  const inner = () => Array.from(element.childNodes).map(inline).join('')

  switch (tag) {
    case 'BR':
      return '\n'
    case 'STRONG':
    case 'B':
      return `**${inner().trim()}**`
    case 'EM':
    case 'I':
      return `*${inner().trim()}*`
    case 'U':
      return `<u>${inner().trim()}</u>`
    case 'S':
    case 'STRIKE':
    case 'DEL':
      return `~~${inner().trim()}~~`
    case 'MARK':
      return `<mark>${inner().trim()}</mark>`
    case 'CODE':
      return `\`${inner().trim()}\``
    case 'A': {
      const href = element.getAttribute('href')
      return href ? `[${inner().trim() || href}](${href})` : inner()
    }
    case 'SPAN':
    case 'FONT':
      return inner()
    default:
      return inner()
  }
}

function listToMarkdown(list: HTMLElement, depth: number): string {
  const ordered = list.tagName === 'OL'
  const indent = '  '.repeat(depth)
  const lines: string[] = []
  let index = 1

  for (const child of Array.from(list.children)) {
    if (child.tagName !== 'LI') continue
    const holder = document.createElement('div')
    const nested: string[] = []
    for (const node of Array.from(child.childNodes)) {
      if (node.nodeType === 1) {
        const tag = (node as HTMLElement).tagName
        if (tag === 'UL' || tag === 'OL') {
          nested.push(listToMarkdown(node as HTMLElement, depth + 1))
          continue
        }
      }
      holder.appendChild(node.cloneNode(true))
    }
    const text = holder.textContent?.replace(/\s+/g, ' ').trim() ?? ''
    const prefix = ordered ? `${index}. ` : '- '
    lines.push(`${indent}${prefix}${text}`)
    lines.push(...nested.filter(Boolean))
    index += 1
  }
  return lines.join('\n')
}

function block(node: Node): string {
  if (node.nodeType === 3) {
    const text = (node.textContent ?? '').trim()
    return text ? text : ''
  }
  if (node.nodeType !== 1) return ''
  const element = node as HTMLElement
  const tag = element.tagName

  if (tag === 'UL' || tag === 'OL') return listToMarkdown(element, 0)
  if (tag === 'H1') return `# ${inlineText(element)}`
  if (tag === 'H2') return `## ${inlineText(element)}`
  if (tag === 'H3' || tag === 'H4') return `### ${inlineText(element)}`
  if (tag === 'BLOCKQUOTE') {
    return blockChildren(element)
      .split('\n')
      .map((line) => `> ${line}`)
      .join('\n')
  }
  if (tag === 'HR') return '---'

  // DIV / P / SPAN 等容器：混合行内与块级子节点
  const hasBlockChild = Array.from(element.children).some((child) =>
    ['UL', 'OL', 'P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE'].includes(child.tagName)
  )
  if (!hasBlockChild) {
    const text = Array.from(element.childNodes).map(inline).join('').trim()
    return text
  }
  return blockChildren(element)
}

function inlineText(element: HTMLElement): string {
  return Array.from(element.childNodes).map(inline).join('').trim()
}

function blockChildren(element: HTMLElement): string {
  const parts: string[] = []
  let inlineBuffer = ''
  const flush = () => {
    const text = inlineBuffer.trim()
    if (text) parts.push(text)
    inlineBuffer = ''
  }
  for (const node of Array.from(element.childNodes)) {
    if (node.nodeType === 1) {
      const tag = (node as HTMLElement).tagName
      if (['UL', 'OL', 'P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE'].includes(tag)) {
        flush()
        const piece = block(node)
        if (piece) parts.push(piece)
        continue
      }
    }
    inlineBuffer += inline(node)
  }
  flush()
  return parts.join('\n')
}

function htmlToMarkdown(html?: string): string {
  if (!html) return ''
  if (!/<\/?[a-z][\s\S]*>/i.test(html)) return html.trim()
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html')
  return blockChildren(doc.body)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function fieldLines(resume: ResumeData): string[] {
  const { basic } = resume
  const labels: Array<[string, string]> = [
    ['name', basic.name],
    ['title', basic.title],
    ['employementStatus', basic.employementStatus],
    ['birthDate', basic.birthDate],
    ['email', basic.email],
    ['phone', basic.phone],
    ['location', basic.location]
  ]
  const lines = labels
    .filter(([, value]) => value)
    .map(([key, value]) => `- **${BASIC_FIELD_LABELS[key] ?? key}**：${value}`)
  for (const field of basic.customFields ?? []) {
    if (field.value) lines.push(`- **${field.label || '自定义'}**：${field.value}`)
  }
  return lines
}

function sectionBody(resume: ResumeData, sectionId: string): string {
  switch (sectionId) {
    case 'skills':
      return htmlToMarkdown(resume.skillContent)
    case 'selfEvaluation':
      return htmlToMarkdown(resume.selfEvaluationContent)
    case 'experience':
      return resume.experience
        .filter((item) => item.visible !== false)
        .map((item) =>
          [
            `### ${[item.company, item.position].filter(Boolean).join(' · ') || '未命名'}`,
            item.date,
            htmlToMarkdown(item.details)
          ]
            .filter(Boolean)
            .join('\n')
        )
        .join('\n\n')
    case 'education':
      return resume.education
        .filter((item) => item.visible !== false)
        .map((item) =>
          [
            `### ${[item.school, item.major, item.degree].filter(Boolean).join(' · ') || '未命名'}`,
            [item.startDate, item.endDate].filter(Boolean).join(' - '),
            item.gpa ? `GPA ${item.gpa}` : '',
            htmlToMarkdown(item.description ?? '')
          ]
            .filter(Boolean)
            .join('\n')
        )
        .join('\n\n')
    case 'projects':
      return resume.projects
        .filter((item) => item.visible !== false)
        .map((item) =>
          [
            `### ${[item.name, item.role].filter(Boolean).join(' · ') || '未命名'}`,
            item.date,
            item.link ? `链接：${item.link}` : '',
            htmlToMarkdown(item.description)
          ]
            .filter(Boolean)
            .join('\n')
        )
        .join('\n\n')
    case 'certificates':
      return resume.certificates.map((_, index) => `证书图片 ${index + 1}（请从简历中另存）`).join('\n\n')
    default:
      return (resume.customData[sectionId] ?? [])
        .filter((item) => item.visible !== false)
        .map((item) =>
          [
            `### ${[item.title, item.subtitle].filter(Boolean).join(' · ') || '未命名'}`,
            item.dateRange,
            htmlToMarkdown(item.description)
          ]
            .filter(Boolean)
            .join('\n')
        )
        .join('\n\n')
  }
}

export function resumeToMarkdown(resume: ResumeData): string {
  const parts: string[] = [`# ${resume.basic.name || resume.title}`, '']
  if (resume.basic.title) parts.splice(1, 0, `> ${resume.basic.title}`, '')

  const basic = fieldLines(resume)
  if (basic.length > 0) parts.push(...basic, '')

  const ordered = [...resume.menuSections].sort((a, b) => a.order - b.order)
  for (const section of ordered) {
    if (!section.enabled || section.id === 'basic') continue
    const body = sectionBody(resume, section.id)
    if (!body.trim()) continue
    parts.push(`## ${section.title || section.id}`, '', body, '')
  }
  return parts.join('\n').replace(/\n{3,}/g, '\n\n').trim()
}
