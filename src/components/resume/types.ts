/**
 * 简历工坊 · 数据模型
 *
 * 功能参考 MmzMing/ToolBox（MIT License）的「简历工坊」，在本博客内以 React 重新实现。
 * 为兼容从该工具箱导出的 JSON，以下字段名与形状保持不变：
 * - `employementStatus` 为既有字段名，不做"顺手修正"；
 * - 日期一律为显示字符串（`2021/07`、`2021/07 - 至今`）；
 * - 章节标识是字符串（basic / skills / ... / custom-1），不是枚举。
 */

export type PhotoAspectRatio = '1:1' | '4:3' | '3:4' | '16:9' | 'custom'

export type PhotoBorderRadius = 'none' | 'medium' | 'full' | 'custom'

export type PhotoConfig = {
  width: number
  height: number
  aspectRatio: PhotoAspectRatio
  borderRadius: PhotoBorderRadius
  customBorderRadius: number
  visible?: boolean
}

export const STANDARD_MODULE_IDS = [
  'skills',
  'experience',
  'projects',
  'education',
  'selfEvaluation',
  'certificates'
] as const

export type StandardModuleId = (typeof STANDARD_MODULE_IDS)[number]

export type SectionId = string

export type BasicFieldKey =
  | 'name'
  | 'title'
  | 'employementStatus'
  | 'birthDate'
  | 'email'
  | 'phone'
  | 'location'

export type BasicFieldType = 'date' | 'textarea' | 'text' | 'editor'

export type BasicField = {
  id: string
  key: BasicFieldKey
  label: string
  type?: BasicFieldType
  visible: boolean
  custom?: boolean
}

export type CustomField = {
  id: string
  label: string
  value: string
  icon?: string
  visible?: boolean
  custom?: boolean
  displayLabel?: boolean
}

export type BasicInfo = {
  birthDate: string
  name: string
  title: string
  email: string
  phone: string
  location: string
  icons: Record<string, string>
  /** 拼写为历史字段名，保留 */
  employementStatus: string
  photo: string
  photoConfig: PhotoConfig
  fieldOrder?: BasicField[]
  customFields: CustomField[]
  githubKey: string
  githubUseName: string
  githubContributionsVisible: boolean
  layout?: 'left' | 'center' | 'right'
}

export type Education = {
  id: string
  school: string
  major: string
  degree: string
  startDate: string
  endDate: string
  gpa?: string
  description?: string
  visible?: boolean
}

export type Experience = {
  id: string
  company: string
  position: string
  date: string
  details: string
  visible?: boolean
}

export type Project = {
  id: string
  name: string
  role: string
  date: string
  description: string
  visible: boolean
  link?: string
  linkLabel?: string
}

export type Certificate = {
  id: string
  url: string
  width: number
}

export type CustomItem = {
  id: string
  title: string
  subtitle: string
  dateRange: string
  description: string
  visible: boolean
}

export type MenuSection = {
  id: SectionId
  title: string
  icon: string
  enabled: boolean
  order: number
}

export type GlobalSettings = {
  themeColor?: string
  fontFamily?: string
  baseFontSize?: number
  pagePadding?: number
  paragraphSpacing?: number
  lineHeight?: number
  sectionSpacing?: number
  headerSize?: number
  subheaderSize?: number
  useIconMode?: boolean
  centerSubtitle?: boolean
  flexibleHeaderLayout?: boolean
  autoOnePage?: boolean
  pageBreakLinesVisible?: boolean
}

export type ResumeData = {
  id: string
  title: string
  createdAt: string
  updatedAt: string
  templateId: string | null
  basic: BasicInfo
  education: Education[]
  experience: Experience[]
  projects: Project[]
  certificates: Certificate[]
  customData: Record<string, CustomItem[]>
  /** 富文本 HTML */
  skillContent: string
  selfEvaluationContent: string
  activeSection: string
  draggingProjectId: string | null
  menuSections: MenuSection[]
  globalSettings: GlobalSettings
}

export type TemplateColorScheme = {
  primary: string
  secondary: string
  background: string
  text: string
}

export type TemplateSpacing = {
  sectionGap: number
  itemGap: number
  contentPadding: number
}

export type ResumeTemplate = {
  id: string
  layout: string
  colorScheme: TemplateColorScheme
  spacing: TemplateSpacing
  basic: { layout?: 'left' | 'center' | 'right' }
  availableSections?: string[]
}
