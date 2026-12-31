/**
 * 简历工坊 · 纯函数服务层
 *
 * 移植自 MmzMing/ToolBox（MIT License）的 resume.service / history / page-break / rich-text，
 * 去掉了 i18n、DOMPurify、uuid 等依赖，改为本博客自带的实现。
 */
import {
  A4_HEIGHT_PX,
  DEFAULT_FIELD_ORDER,
  DEFAULT_GLOBAL_SETTINGS,
  DEFAULT_PHOTO_CONFIG,
  DEFAULT_SECTION_ICONS,
  LEGACY_SECTION_EMOJI_ICONS,
  MAX_PAGE_BREAK_LINES,
  RESUME_MAX_ITEMS_PER_LIST
} from './constants'
import type {
  BasicField,
  Certificate,
  CustomField,
  CustomItem,
  Education,
  Experience,
  GlobalSettings,
  MenuSection,
  PhotoConfig,
  Project,
  ResumeData
} from './types'

export const DATE_RANGE_SEPARATOR = ' - '
export const PRESENT_TOKENS = ['至今', 'Present', 'Now'] as const

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = (Math.random() * 16) | 0
    const value = char === 'x' ? random : (random & 0x3) | 0x8
    return value.toString(16)
  })
}

/* ------------------------------ 日期 ------------------------------ */

export function isPresentValue(value: string | undefined): boolean {
  if (!value) return false
  return PRESENT_TOKENS.some((token) => value.includes(token))
}

export function splitDateRange(value: string | undefined): { start: string; end: string } {
  if (!value) return { start: '', end: '' }

  if (value.includes(DATE_RANGE_SEPARATOR)) {
    const [start = '', end = ''] = value.split(DATE_RANGE_SEPARATOR)
    return { start: start.trim(), end: end.trim() }
  }

  const matched = value.match(/^(\S+)\s*(?:-|–|—)\s*(\S+)$/)
  if (matched) return { start: matched[1], end: matched[2] }

  return { start: value, end: '' }
}

export function joinDateRange(start: string, end: string): string {
  if (start && end) return `${start}${DATE_RANGE_SEPARATOR}${end}`
  return start || end
}

export function splitEditableRange(value: string | undefined): { start: string; end: string } {
  const { start, end } = splitDateRange(value)
  return !end && isPresentValue(start) ? { start: '', end: start } : { start, end }
}

/** 只认 YYYY-MM / YYYY-MM-DD / YYYY.MM / YYYY/MM / YYYY */
export function parseDisplayDate(value: string): Date | null {
  const normalized = value.trim().replace(/[./]/g, '-')
  const matched = /^(\d{4})(?:-(\d{1,2}))?(?:-\d{1,2})?$/.exec(normalized)
  if (!matched) return null

  const year = Number(matched[1])
  const month = matched[2] ? Number(matched[2]) : 1
  if (month < 1 || month > 12) return null
  return new Date(Date.UTC(year, month - 1, 1))
}

export function toStoredMonth(date: Date): string {
  return `${date.getUTCFullYear()}/${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

export function toPickerDate(value: string | undefined): Date | null {
  if (!value) return null
  const parsed = parseDisplayDate(value)
  if (!parsed) return null
  return new Date(parsed.getUTCFullYear(), parsed.getUTCMonth(), 1)
}

export function fromPickerMonth(date: Date): string {
  return toStoredMonth(new Date(Date.UTC(date.getFullYear(), date.getMonth(), 1)))
}

/** input[type=month] 使用 YYYY-MM，与存储的 YYYY/MM 互转 */
export function storedToMonthInput(value: string | undefined): string {
  const parsed = parseDisplayDate(value ?? '')
  if (!parsed) return ''
  return `${parsed.getUTCFullYear()}-${String(parsed.getUTCMonth() + 1).padStart(2, '0')}`
}

export function monthInputToStored(value: string): string {
  const matched = /^(\d{4})-(\d{1,2})/.exec(value)
  if (!matched) return ''
  const month = Math.min(12, Math.max(1, Number(matched[2])))
  return `${matched[1]}/${String(month).padStart(2, '0')}`
}

export function formatDisplayDate(value: string | undefined): string {
  if (!value) return ''
  if (value.includes(DATE_RANGE_SEPARATOR)) {
    const { start, end } = splitDateRange(value)
    return joinDateRange(formatDisplayDate(start), formatDisplayDate(end))
  }
  const date = parseDisplayDate(value)
  if (!date) return value
  return toStoredMonth(date)
}

export function formatDisplayDateRange(startDate: string | undefined, endDate: string | undefined): string {
  return joinDateRange(formatDisplayDate(startDate).trim(), formatDisplayDate(endDate).trim())
}

/* ------------------------------ 照片 ------------------------------ */

export function isFixedBasicField(field: Pick<BasicField, 'key'>): boolean {
  return field.key === 'name' || field.key === 'title'
}

export function ratioMultiplier(ratio: PhotoConfig['aspectRatio']): number {
  switch (ratio) {
    case '4:3':
      return 4 / 3
    case '3:4':
      return 3 / 4
    case '16:9':
      return 16 / 9
    default:
      return 1
  }
}

export function photoBorderRadiusValue(config?: PhotoConfig): string {
  if (!config) return '0'
  switch (config.borderRadius) {
    case 'medium':
      return '0.5rem'
    case 'full':
      return '9999px'
    case 'custom':
      return `${config.customBorderRadius}px`
    default:
      return '0'
  }
}

/* ------------------------------ 分页 ------------------------------ */

export function a4ContentHeight(pagePadding: number): number {
  return A4_HEIGHT_PX - pagePadding * 2
}

export function onePageScale(contentHeight: number, pagePadding: number): number {
  const usable = a4ContentHeight(pagePadding)
  if (usable <= 0 || contentHeight <= 0) return 1
  return Math.min(1, usable / contentHeight)
}

export function pageBreakOffsets(
  pagePadding: number,
  contentHeight: number,
  scaleFactor = 1
): number[] {
  const usable = a4ContentHeight(pagePadding)
  if (usable <= 0 || contentHeight <= 0 || scaleFactor <= 0) return []

  const perPage = usable / scaleFactor
  const pageCount = Math.ceil((contentHeight - pagePadding * 2) / perPage)
  const offsets: number[] = []

  for (let pageNumber = 1; pageNumber < Math.min(pageCount, MAX_PAGE_BREAK_LINES); pageNumber += 1) {
    const top = pagePadding + pageNumber * perPage
    if (top <= contentHeight) offsets.push(top)
  }
  return offsets
}

export function snapBreakOffsets(idealOffsets: number[], safePoints: number[], minPageHeight: number): number[] {
  const sorted = safePoints.filter((point) => Number.isFinite(point) && point > 0).sort((a, b) => a - b)
  const snapped: number[] = []
  let previous = 0

  for (const ideal of idealOffsets) {
    let chosen = ideal
    for (let index = sorted.length - 1; index >= 0; index -= 1) {
      const point = sorted[index]
      if (point > ideal || point <= previous) continue
      if (point - previous >= minPageHeight) {
        chosen = point
        break
      }
    }
    snapped.push(chosen)
    previous = chosen
  }
  return snapped
}

/* ------------------------------ 章节与条目 ------------------------------ */

export function reorderMenuSections(sections: MenuSection[], nextOrder: MenuSection[]): MenuSection[] {
  const basic = sections.find((section) => section.id === 'basic')
  const rest = nextOrder.filter((section) => section.id !== 'basic')
  const ordered = [...(basic ? [basic] : []), ...rest]
  return ordered.map((section, index) => ({ ...section, order: index }))
}

export function nextCustomSectionId(sections: MenuSection[]): string {
  let index = sections.length + 1
  while (sections.some((section) => section.id === `custom-${index}`)) index += 1
  return `custom-${index}`
}

export function createDefaultCustomItem(title: string): CustomItem {
  return { id: generateId(), title, subtitle: '', dateRange: '', description: '', visible: true }
}

export function createDefaultExperience(): Experience {
  return { id: generateId(), company: '', position: '', date: '', details: '', visible: true }
}

export function createDefaultEducation(): Education {
  return {
    id: generateId(),
    school: '',
    major: '',
    degree: '',
    startDate: '',
    endDate: '',
    gpa: '',
    description: '',
    visible: true
  }
}

export function createDefaultProject(): Project {
  return { id: generateId(), name: '', role: '', date: '', description: '', visible: true }
}

export function sanitizeFileName(title: string, fallback = 'resume'): string {
  const cleaned = title
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
  return cleaned || fallback
}

export function resumeFileName(title: string): string {
  return `${sanitizeFileName(title)}.json`
}

/* ------------------------------ 链接与自定义字段 ------------------------------ */

export const UNSAFE_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

const ABSOLUTE_PROTOCOL_REGEX = /^[a-z][a-z\d+\-.]*:/i
const SAFE_PROTOCOL_REGEX = /^https?:/i

export function getProjectLinkHref(link?: string): string | null {
  const value = link?.trim()
  if (!value) return null
  if (SAFE_PROTOCOL_REGEX.test(value)) return value
  if (ABSOLUTE_PROTOCOL_REGEX.test(value)) return null
  return `https://${value}`
}

export function getProjectLinkLabel(
  project: Pick<Project, 'link' | 'linkLabel'>,
  options?: { preferFullUrl?: boolean }
): string {
  const customLabel = project.linkLabel?.trim()
  if (customLabel) return customLabel

  const originalLink = project.link?.trim()
  if (!originalLink) return ''
  if (options?.preferFullUrl) return originalLink

  const href = getProjectLinkHref(originalLink)
  if (!href) return originalLink
  try {
    return new URL(href).hostname.replace(/^www\./, '')
  } catch {
    return originalLink
  }
}

export function getProjectLinkMeta(
  project: Pick<Project, 'link' | 'linkLabel'>,
  options?: { preferFullUrl?: boolean }
): { href: string; label: string; title: string } | null {
  const href = getProjectLinkHref(project.link)
  if (!href) return null
  return { href, label: getProjectLinkLabel(project, options), title: project.link?.trim() || href }
}

const trimText = (value?: string) => value?.trim() || ''

export function getCustomFieldDisplayText(field: Pick<CustomField, 'label' | 'value' | 'displayLabel'>): string {
  const label = trimText(field.label)
  const value = trimText(field.value)
  if (field.displayLabel) return label || value
  return value
}

export function shouldShowCustomFieldLabelPrefix(field: Pick<CustomField, 'label' | 'displayLabel'>): boolean {
  return !field.displayLabel && Boolean(trimText(field.label))
}

export function getCustomFieldHref(field: Pick<CustomField, 'value' | 'displayLabel'>): string | null {
  if (!field.displayLabel) return null
  return getProjectLinkHref(field.value)
}

/* ------------------------------ 富文本 ------------------------------ */

const HTML_TAG_REGEX = /<\/?[a-z][\s\S]*>/i
const EMPTY_PARAGRAPH_REGEX = /<p>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>/gi
const HTML_BREAK_REGEX = /<br\s*\/?>/gi
const HTML_ANY_TAG_REGEX = /<\/?[^>]+>/g
const INVISIBLE_WHITESPACE_REGEX = /[\s\u200B-\u200D\uFEFF]/g
const TRAILING_LIST_PARAGRAPH_REGEX = /(<\/(?:ul|ol)>)\s*<p>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>\s*$/i
const RICH_TEXT_ANCHOR_REGEX = /<a\b([^>]*)>/gi
const CLASS_ATTRIBUTE_REGEX = /\bclass\s*=\s*("([^"]*)"|'([^']*)')/i
const CLASS_ATTRIBUTE_GLOBAL_REGEX = /\bclass\s*=\s*("([^"]*)"|'([^']*)')/gi
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DOMAIN_REGEX =
  /^(?:www\.)?[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+(?:[/?#][^\s]*)?$/i
const SAFE_LINK_PROTOCOL_REGEX = /^(https?:|mailto:|tel:)/i
const ANY_PROTOCOL_REGEX = /^[a-z][a-z\d+\-.]*:/i
const LEGACY_RICH_TEXT_CLASSES = new Set(['custom-list', 'custom-list-ordered'])

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const decorateRichTextAnchors = (content: string) =>
  content.replace(RICH_TEXT_ANCHOR_REGEX, (match, attrs: string) => {
    if (CLASS_ATTRIBUTE_REGEX.test(attrs)) {
      return match.replace(CLASS_ATTRIBUTE_REGEX, (_classMatch, quotedValue, doubleQuoted, singleQuoted) => {
        const currentValue = doubleQuoted ?? singleQuoted ?? quotedValue ?? ''
        const classes = currentValue.split(/\s+/).filter(Boolean)
        if (!classes.includes('rich-text-link')) classes.push('rich-text-link')
        return `class="${classes.join(' ')}"`
      })
    }
    return `<a class="rich-text-link"${attrs}>`
  })

const stripLegacyRichTextClasses = (content?: string) => {
  if (!content) return ''
  return content.replace(CLASS_ATTRIBUTE_GLOBAL_REGEX, (_match, quotedValue, doubleQuoted, singleQuoted) => {
    const currentValue = doubleQuoted ?? singleQuoted ?? quotedValue ?? ''
    const classes = currentValue
      .split(/\s+/)
      .filter(Boolean)
      .filter((className: string) => !LEGACY_RICH_TEXT_CLASSES.has(className))
    return classes.length ? `class="${classes.join(' ')}"` : ''
  })
}

const stripTrailingListParagraph = (content?: string) => {
  if (!content) return ''
  let normalized = content
  while (TRAILING_LIST_PARAGRAPH_REGEX.test(normalized)) {
    normalized = normalized.replace(TRAILING_LIST_PARAGRAPH_REGEX, '$1')
  }
  return normalized
}

export const normalizeLinkHref = (href?: string): string | null => {
  if (!href) return null
  const value = href.trim()
  if (!value) return null
  if (SAFE_LINK_PROTOCOL_REGEX.test(value)) return value
  if (value.startsWith('//')) return `https:${value}`
  if (EMAIL_REGEX.test(value)) return `mailto:${value}`
  if (DOMAIN_REGEX.test(value)) return `https://${value}`
  if (ANY_PROTOCOL_REGEX.test(value)) return null
  return null
}

const RICH_TEXT_ALLOWED_TAGS = new Set([
  'P', 'BR', 'HR', 'DIV', 'SPAN', 'H1', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI',
  'BLOCKQUOTE', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'STRIKE', 'DEL', 'MARK',
  'CODE', 'PRE', 'A'
])
const RICH_TEXT_DROP_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'IMG', 'SVG', 'FORM', 'INPUT', 'TEXTAREA', 'BUTTON'])
const RICH_TEXT_ALLOWED_ATTRS = new Set(['href', 'target', 'rel', 'style', 'class', 'data-color'])
const SAFE_STYLE_PROPS = new Set([
  'color', 'background-color', 'text-align', 'font-weight', 'font-style', 'text-decoration', 'text-decoration-line'
])

function sanitizeElement(element: Element): void {
  for (const node of Array.from(element.childNodes)) {
    if (node.nodeType === 8) {
      node.parentNode?.removeChild(node)
      continue
    }
    if (node.nodeType !== 1) continue

    const child = node as Element
    const tag = child.tagName

    if (RICH_TEXT_DROP_TAGS.has(tag)) {
      child.remove()
      continue
    }

    if (!RICH_TEXT_ALLOWED_TAGS.has(tag)) {
      sanitizeElement(child)
      const parent = child.parentNode
      if (parent) {
        while (child.firstChild) parent.insertBefore(child.firstChild, child)
        parent.removeChild(child)
      }
      continue
    }

    for (const attr of Array.from(child.attributes)) {
      const name = attr.name.toLowerCase()
      if (!RICH_TEXT_ALLOWED_ATTRS.has(name)) {
        child.removeAttribute(attr.name)
        continue
      }
      if (name === 'href') {
        const safe = normalizeLinkHref(attr.value)
        if (safe) child.setAttribute('href', safe)
        else {
          child.removeAttribute('href')
          child.classList.remove('rich-text-link')
        }
      } else if (name === 'style') {
        const kept: string[] = []
        for (const chunk of attr.value.split(';')) {
          const index = chunk.indexOf(':')
          if (index < 0) continue
          const key = chunk.slice(0, index).trim().toLowerCase()
          const value = chunk.slice(index + 1).trim()
          if (SAFE_STYLE_PROPS.has(key) && !/url\s*\(|expression|javascript:/i.test(value)) {
            kept.push(`${key}:${value}`)
          }
        }
        if (kept.length) child.setAttribute('style', kept.join(';'))
        else child.removeAttribute('style')
      } else if (name === 'class') {
        const classes = attr.value.split(/\s+/).filter((item) => /^[a-zA-Z0-9_-]+$/.test(item))
        if (classes.length) child.setAttribute('class', classes.join(' '))
        else child.removeAttribute('class')
      } else if (name === 'target' || name === 'rel') {
        // 统一在下面重写
        child.removeAttribute(attr.name)
      }
    }

    if (child.tagName === 'A') {
      child.setAttribute('rel', 'noopener noreferrer')
      child.setAttribute('target', '_blank')
      const classes = (child.getAttribute('class') ?? '').split(/\s+/).filter(Boolean)
      if (!classes.includes('rich-text-link')) classes.push('rich-text-link')
      child.setAttribute('class', classes.join(' '))
    }

    sanitizeElement(child)
  }
}

export const sanitizeRichTextHtml = (content: string): string => {
  if (typeof window === 'undefined' || typeof DOMParser === 'undefined') {
    return escapeHtml(content)
  }
  try {
    const doc = new DOMParser().parseFromString(`<!doctype html><html><body>${content}</body></html>`, 'text/html')
    sanitizeElement(doc.body)
    return doc.body.innerHTML
  } catch {
    return escapeHtml(content)
  }
}

export const normalizeRichTextContent = (content?: string): string => {
  if (!content) return ''
  let normalized = content

  if (!HTML_TAG_REGEX.test(content)) {
    normalized = escapeHtml(content).replace(/\r\n|\r|\n/g, '<br />')
  }

  normalized = decorateRichTextAnchors(stripTrailingListParagraph(stripLegacyRichTextClasses(normalized))).replace(
    EMPTY_PARAGRAPH_REGEX,
    '<p><br /></p>'
  )

  return sanitizeRichTextHtml(normalized)
}

export const hasMeaningfulRichTextContent = (content?: string): boolean => {
  if (!content) return false
  if (!HTML_TAG_REGEX.test(content)) {
    return content.replace(INVISIBLE_WHITESPACE_REGEX, '').length > 0
  }
  const plainText = content
    .replace(EMPTY_PARAGRAPH_REGEX, '')
    .replace(HTML_BREAK_REGEX, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(HTML_ANY_TAG_REGEX, '')
    .replace(INVISIBLE_WHITESPACE_REGEX, '')
  return plainText.length > 0
}

/* ------------------------------ 归一化 ------------------------------ */

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const str = (value: unknown, fallback = ''): string => (typeof value === 'string' ? value : fallback)
const num = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : fallback
const bool = (value: unknown, fallback: boolean): boolean => (typeof value === 'boolean' ? value : fallback)

const arr = <T,>(value: unknown, map: (item: unknown) => T | null): T[] =>
  Array.isArray(value)
    ? value.slice(0, RESUME_MAX_ITEMS_PER_LIST).map(map).filter((item): item is T => item !== null)
    : []

function normalizePhotoConfig(value: unknown): PhotoConfig {
  if (!isRecord(value)) return { ...DEFAULT_PHOTO_CONFIG }
  return {
    width: num(value.width, DEFAULT_PHOTO_CONFIG.width),
    height: num(value.height, DEFAULT_PHOTO_CONFIG.height),
    aspectRatio: (['1:1', '4:3', '3:4', '16:9', 'custom'] as const).includes(value.aspectRatio as '1:1')
      ? (value.aspectRatio as PhotoConfig['aspectRatio'])
      : DEFAULT_PHOTO_CONFIG.aspectRatio,
    borderRadius: (['none', 'medium', 'full', 'custom'] as const).includes(value.borderRadius as 'none')
      ? (value.borderRadius as PhotoConfig['borderRadius'])
      : DEFAULT_PHOTO_CONFIG.borderRadius,
    customBorderRadius: num(value.customBorderRadius, 0),
    visible: bool(value.visible, true)
  }
}

function normalizeBasicField(value: unknown): BasicField | null {
  if (!isRecord(value)) return null
  return {
    id: str(value.id, generateId()),
    key: str(value.key, 'name') as BasicField['key'],
    label: str(value.label),
    type: value.type === 'date' || value.type === 'textarea' || value.type === 'editor' ? value.type : 'text',
    visible: bool(value.visible, true),
    custom: bool(value.custom, false)
  }
}

function normalizeCustomField(value: unknown): CustomField | null {
  if (!isRecord(value)) return null
  return {
    id: str(value.id, generateId()),
    label: str(value.label),
    value: str(value.value),
    icon: typeof value.icon === 'string' ? value.icon : undefined,
    visible: bool(value.visible, true),
    custom: bool(value.custom, true),
    displayLabel: bool(value.displayLabel, true)
  }
}

function normalizeSectionIcon(icon: unknown, sectionId: string): string {
  const value = str(icon)
  if (!value) return DEFAULT_SECTION_ICONS[sectionId] ?? 'FileText'
  return LEGACY_SECTION_EMOJI_ICONS[value] ?? value
}

function normalizeMenuSection(value: unknown): MenuSection | null {
  if (!isRecord(value) || typeof value.id !== 'string') return null
  return {
    id: value.id,
    title: str(value.title),
    icon: normalizeSectionIcon(value.icon, value.id),
    enabled: bool(value.enabled, true),
    order: num(value.order, 0)
  }
}

function normalizeEducation(value: unknown): Education | null {
  if (!isRecord(value)) return null
  return {
    id: str(value.id, generateId()),
    school: str(value.school),
    major: str(value.major),
    degree: str(value.degree),
    startDate: str(value.startDate),
    endDate: str(value.endDate),
    gpa: str(value.gpa),
    description: str(value.description),
    visible: bool(value.visible, true)
  }
}

function normalizeExperience(value: unknown): Experience | null {
  if (!isRecord(value)) return null
  return {
    id: str(value.id, generateId()),
    company: str(value.company),
    position: str(value.position),
    date: str(value.date),
    details: str(value.details),
    visible: bool(value.visible, true)
  }
}

function normalizeProject(value: unknown): Project | null {
  if (!isRecord(value)) return null
  return {
    id: str(value.id, generateId()),
    name: str(value.name),
    role: str(value.role),
    date: str(value.date),
    description: str(value.description),
    visible: bool(value.visible, true),
    link: typeof value.link === 'string' ? value.link : undefined,
    linkLabel: typeof value.linkLabel === 'string' ? value.linkLabel : undefined
  }
}

function normalizeCertificate(value: unknown): Certificate | null {
  if (!isRecord(value)) return null
  return { id: str(value.id, generateId()), url: str(value.url), width: num(value.width, 100) }
}

function normalizeGlobalSettings(value: unknown): GlobalSettings {
  if (!isRecord(value)) return { ...DEFAULT_GLOBAL_SETTINGS }
  const settings: GlobalSettings = { ...DEFAULT_GLOBAL_SETTINGS }
  const numberKeys = [
    'baseFontSize',
    'pagePadding',
    'paragraphSpacing',
    'lineHeight',
    'sectionSpacing',
    'headerSize',
    'subheaderSize'
  ] as const
  const booleanKeys = [
    'useIconMode',
    'centerSubtitle',
    'flexibleHeaderLayout',
    'autoOnePage',
    'pageBreakLinesVisible'
  ] as const
  for (const key of numberKeys) {
    if (typeof value[key] === 'number') settings[key] = value[key] as number
  }
  for (const key of booleanKeys) {
    if (typeof value[key] === 'boolean') settings[key] = value[key] as boolean
  }
  if (typeof value.themeColor === 'string') settings.themeColor = value.themeColor
  if (typeof value.fontFamily === 'string') settings.fontFamily = value.fontFamily
  return settings
}

export function normalizeResume(input: unknown): ResumeData | null {
  if (!isRecord(input)) return null

  const basic = isRecord(input.basic) ? input.basic : {}
  const fieldOrder = arr(basic.fieldOrder, normalizeBasicField)
  const customData: Record<string, CustomItem[]> = {}

  if (isRecord(input.customData)) {
    for (const [sectionId, items] of Object.entries(input.customData).slice(0, RESUME_MAX_ITEMS_PER_LIST)) {
      if (UNSAFE_OBJECT_KEYS.has(sectionId)) continue
      customData[sectionId] = arr(items, (item) => {
        if (!isRecord(item)) return null
        return {
          id: str(item.id, generateId()),
          title: str(item.title),
          subtitle: str(item.subtitle),
          dateRange: str(item.dateRange),
          description: str(item.description),
          visible: bool(item.visible, true)
        }
      })
    }
  }

  const menuSections = arr(input.menuSections, normalizeMenuSection).sort((left, right) => left.order - right.order)

  if (!menuSections.some((section) => section.id === 'basic')) {
    menuSections.unshift({
      id: 'basic',
      title: '基本信息',
      icon: DEFAULT_SECTION_ICONS.basic,
      enabled: true,
      order: -1
    })
  }

  return {
    id: str(input.id, generateId()),
    title: str(input.title, '未命名简历'),
    createdAt: str(input.createdAt, new Date(0).toISOString()),
    updatedAt: str(input.updatedAt, new Date(0).toISOString()),
    templateId: typeof input.templateId === 'string' ? input.templateId : null,
    basic: {
      birthDate: str(basic.birthDate),
      name: str(basic.name),
      title: str(basic.title),
      email: str(basic.email),
      phone: str(basic.phone),
      location: str(basic.location),
      icons: isRecord(basic.icons)
        ? Object.fromEntries(
            Object.entries(basic.icons).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
          )
        : {},
      employementStatus: str(basic.employementStatus),
      photo: str(basic.photo),
      photoConfig: normalizePhotoConfig(basic.photoConfig),
      fieldOrder: fieldOrder.length > 0 ? fieldOrder : [...DEFAULT_FIELD_ORDER],
      customFields: arr(basic.customFields, normalizeCustomField),
      githubKey: str(basic.githubKey),
      githubUseName: str(basic.githubUseName),
      githubContributionsVisible: bool(basic.githubContributionsVisible, false),
      layout: basic.layout === 'center' || basic.layout === 'right' ? basic.layout : 'left'
    },
    education: arr(input.education, normalizeEducation),
    experience: arr(input.experience, normalizeExperience),
    projects: arr(input.projects, normalizeProject),
    certificates: arr(input.certificates, normalizeCertificate),
    customData,
    skillContent: str(input.skillContent),
    selfEvaluationContent: str(input.selfEvaluationContent),
    activeSection: str(input.activeSection, 'basic'),
    draggingProjectId: typeof input.draggingProjectId === 'string' ? input.draggingProjectId : null,
    menuSections: menuSections.map((section, index) => ({ ...section, order: index })),
    globalSettings: normalizeGlobalSettings(input.globalSettings)
  }
}

export function parseResumeJson(text: string): ResumeData {
  if (!text.trim()) throw new Error('Resume file is empty')
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('Resume file is not valid JSON')
  }
  const candidate = Array.isArray(parsed) ? parsed[0] : parsed
  const normalized = normalizeResume(candidate)
  if (!normalized) throw new Error('Resume file does not contain a valid resume object')
  return normalized
}

export function reissueResume(resume: ResumeData): ResumeData {
  const now = new Date().toISOString()
  return { ...structuredClone(resume), id: generateId(), createdAt: now, updatedAt: now }
}

/* ------------------------------ 文件同步时间比较 ------------------------------ */

export function parseTimestamp(value: string | undefined): number | null {
  if (!value) return null
  const timestamp = new Date(value).getTime()
  return Number.isFinite(timestamp) ? timestamp : null
}

export function shouldImportFromFile(
  fileResume: Pick<ResumeData, 'updatedAt'>,
  localResume?: Pick<ResumeData, 'updatedAt'>,
  sourceModifiedAt?: number
): boolean {
  if (!localResume) return true

  const fileUpdatedAt = parseTimestamp(fileResume.updatedAt)
  const localUpdatedAt = parseTimestamp(localResume.updatedAt)
  const fileModifiedAt =
    typeof sourceModifiedAt === 'number' && Number.isFinite(sourceModifiedAt) ? sourceModifiedAt : null

  if (fileUpdatedAt !== null && localUpdatedAt !== null) {
    if (fileUpdatedAt !== localUpdatedAt) return fileUpdatedAt > localUpdatedAt
    return fileModifiedAt !== null && fileModifiedAt > localUpdatedAt + 1000
  }
  if (fileUpdatedAt !== null) return true
  if (localUpdatedAt !== null) return fileModifiedAt !== null && fileModifiedAt > localUpdatedAt + 1000
  return fileModifiedAt !== null
}

export function alignResumeTimestampWithFile<T extends Pick<ResumeData, 'updatedAt'>>(
  resume: T,
  sourceModifiedAt?: number
): T {
  if (typeof sourceModifiedAt !== 'number' || !Number.isFinite(sourceModifiedAt)) return resume
  const fileUpdatedAt = parseTimestamp(resume.updatedAt)
  if (fileUpdatedAt !== null && fileUpdatedAt >= sourceModifiedAt) return resume
  return { ...resume, updatedAt: new Date(sourceModifiedAt).toISOString() }
}
