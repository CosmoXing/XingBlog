import type { ResumeTemplate } from './types'

/**
 * 模板注册表：纯数据，不依赖 React。
 * 名称与简介用于模板墙；切换模板时会应用模板自带的设计参数（主题色 / 三档间距 / 页边距）。
 */
export const TEMPLATE_CONFIGS: readonly ResumeTemplate[] = [
  {
    id: 'classic',
    layout: 'classic',
    colorScheme: { primary: '#000000', secondary: '#4b5563', background: '#ffffff', text: '#212529' },
    spacing: { sectionGap: 16, itemGap: 12, contentPadding: 32 },
    basic: { layout: 'left' },
    availableSections: ['skills', 'experience', 'projects', 'education', 'selfEvaluation', 'certificates']
  },
  {
    id: 'modern',
    layout: 'modern',
    colorScheme: { primary: '#1F3A5F', secondary: '#6b7280', background: '#ffffff', text: '#212529' },
    spacing: { sectionGap: 18, itemGap: 10, contentPadding: 0 },
    basic: { layout: 'center' },
    availableSections: ['skills', 'experience', 'projects', 'education', 'selfEvaluation', 'certificates']
  },
  {
    id: 'left-right',
    layout: 'left-right',
    colorScheme: { primary: '#1F3A5F', secondary: '#9ca3af', background: '#ffffff', text: '#212529' },
    spacing: { sectionGap: 24, itemGap: 16, contentPadding: 32 },
    basic: { layout: 'left' },
    availableSections: ['skills', 'experience', 'projects', 'education', 'selfEvaluation', 'certificates']
  },
  {
    id: 'timeline',
    layout: 'timeline',
    colorScheme: { primary: '#18181b', secondary: '#64748b', background: '#ffffff', text: '#212529' },
    spacing: { sectionGap: 14, itemGap: 12, contentPadding: 24 },
    basic: { layout: 'left' },
    availableSections: ['skills', 'experience', 'projects', 'education', 'selfEvaluation', 'certificates']
  },
  {
    id: 'minimalist',
    layout: 'minimalist',
    colorScheme: { primary: '#171717', secondary: '#737373', background: '#ffffff', text: '#171717' },
    spacing: { sectionGap: 32, itemGap: 24, contentPadding: 40 },
    basic: { layout: 'center' },
    availableSections: ['skills', 'experience', 'projects', 'education', 'selfEvaluation', 'certificates']
  },
  {
    id: 'elegant',
    layout: 'elegant',
    colorScheme: { primary: '#18181b', secondary: '#71717a', background: '#ffffff', text: '#27272a' },
    spacing: { sectionGap: 28, itemGap: 18, contentPadding: 32 },
    basic: { layout: 'center' },
    availableSections: ['skills', 'experience', 'projects', 'education', 'selfEvaluation', 'certificates']
  },
  {
    id: 'creative',
    layout: 'creative',
    colorScheme: { primary: '#1F3A5F', secondary: '#64748b', background: '#ffffff', text: '#1e293b' },
    spacing: { sectionGap: 16, itemGap: 14, contentPadding: 16 },
    basic: { layout: 'left' },
    availableSections: ['skills', 'experience', 'projects', 'education', 'selfEvaluation', 'certificates']
  },
  {
    id: 'editorial',
    layout: 'editorial',
    colorScheme: { primary: '#000000', secondary: '#666666', background: '#FFFFFF', text: '#1a1a1a' },
    spacing: { sectionGap: 32, itemGap: 16, contentPadding: 36 },
    basic: { layout: 'left' },
    availableSections: ['basic', 'experience', 'education', 'projects', 'skills', 'selfEvaluation', 'certificates']
  },
  {
    id: 'swiss',
    layout: 'swiss',
    colorScheme: { primary: '#E31C24', secondary: '#64748b', background: '#ffffff', text: '#0f172a' },
    spacing: { sectionGap: 28, itemGap: 18, contentPadding: 36 },
    basic: { layout: 'left' },
    availableSections: ['skills', 'experience', 'projects', 'education', 'selfEvaluation', 'certificates']
  }
]

export const DEFAULT_TEMPLATE_ID = TEMPLATE_CONFIGS[0].id

export function getTemplateById(templateId: string | null | undefined): ResumeTemplate | undefined {
  return TEMPLATE_CONFIGS.find((template) => template.id === templateId)
}

export function getTemplateForResume(templateId: string | null | undefined): ResumeTemplate {
  return getTemplateById(templateId) ?? TEMPLATE_CONFIGS[0]
}

export function templateDesign(template: ResumeTemplate) {
  return {
    themeColor: template.colorScheme.primary,
    sectionSpacing: template.spacing.sectionGap,
    paragraphSpacing: template.spacing.itemGap,
    pagePadding: template.spacing.contentPadding
  }
}

export const TEMPLATE_META: Record<string, { name: string; description: string }> = {
  classic: { name: '经典模板', description: '传统简约的单栏布局，稳重耐看，适合大多数求职场景' },
  modern: { name: '两栏布局', description: '左侧主题色侧栏承载基本信息与教育，右侧主栏展开经历' },
  'left-right': { name: '色块标题', description: '模块标题带主题色底纹与左侧竖线，层次分明' },
  timeline: { name: '时间线风格', description: '竖线圆点串联各章节，突出经历的时间顺序' },
  minimalist: { name: '极简模板', description: '大面积留白与无边框标题，干净纯粹的排版' },
  elegant: { name: '优雅模板', description: '居中标题配两侧分隔线，含蓄而有高级感' },
  creative: { name: '创意模板', description: '圆角彩色页眉与圆角色块标题，灵动活泼' },
  editorial: { name: 'Editorial', description: '画报风排版：超大姓名、粗分隔线与字距拉开的栏目标题' },
  swiss: { name: '瑞士美学', description: '粗字重标题、几何色块与胶囊信息卡的国际主义排版' }
}
