import type { BasicField, GlobalSettings, PhotoConfig } from './types'

export const DEFAULT_PHOTO_CONFIG: PhotoConfig = {
  width: 84,
  height: 84,
  aspectRatio: '1:1',
  borderRadius: 'full',
  customBorderRadius: 0,
  visible: true
}

/** localStorage 键：与工具箱的 `toolbox.resume` 区分开，避免互相同步覆盖 */
export const RESUME_STORAGE_KEY = 'cosmoxing.resume-workshop'
export const FILE_HANDLE_DB = 'CosmoFileHandleDB'
export const FILE_HANDLE_DB_VERSION = 1
export const SYNC_DIRECTORY_HANDLE_KEY = 'syncDirectory'
export const SYNC_DIRECTORY_PATH_KEY = 'syncDirectoryPath'

export const THEME_COLORS = [
  '#000000',
  '#1A1A1A',
  '#333333',
  '#4D4D4D',
  '#666666',
  '#808080',
  '#0F172A',
  '#0047AB',
  '#8B0000',
  '#E31C24',
  '#FF4500',
  '#4B0082',
  '#2E8B57',
  '#0E7490'
] as const

/** 简历纸张可用字体（若系统未安装则回落中文系统字体） */
export const FONT_OPTIONS = [
  {
    id: 'alibaba',
    label: '阿里巴巴普惠体',
    family: "'Alibaba PuHuiTi 3.0', 'Alibaba PuHuiTi', 'PingFang SC', 'Microsoft YaHei', sans-serif"
  },
  {
    id: 'misans',
    label: '小米 MiSans',
    family: "'MiSans', 'PingFang SC', 'Microsoft YaHei', sans-serif"
  },
  {
    id: 'noto',
    label: '思源黑体',
    family: "'Noto Sans SC', 'Source Han Sans SC', 'PingFang SC', 'Microsoft YaHei', sans-serif"
  },
  {
    id: 'serif',
    label: '思源宋体',
    family: "'Source Han Serif SC', 'Noto Serif SC', 'Songti SC', SimSun, serif"
  }
] as const

export const DEFAULT_FONT_FAMILY = FONT_OPTIONS[0].family

export const FONT_SIZE_OPTIONS = [11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28] as const

export const LINE_HEIGHT_MIN = 1
export const LINE_HEIGHT_MAX = 2
export const LINE_HEIGHT_STEP = 0.05

export const PAGE_PADDING_RANGE = { min: 0, max: 100, step: 1 }
export const SECTION_SPACING_RANGE = { min: 0, max: 80, step: 1 }
export const PARAGRAPH_SPACING_RANGE = { min: 0, max: 50, step: 1 }

/** A4 与分页：297mm 在 96dpi 下约 1122.5px */
export const A4_WIDTH_MM = 210
export const A4_HEIGHT_MM = 297
export const A4_WIDTH_PX = (A4_WIDTH_MM * 96) / 25.4
export const A4_HEIGHT_PX = 1122.5
export const PX_PER_MM = 96 / 25.4
export const MAX_PAGE_BREAK_LINES = 20

export const HISTORY_LIMIT = 50
export const HISTORY_GROUP_WINDOW_MS = 1000
export const FILE_SYNC_DEBOUNCE_MS = 1500

export const CERTIFICATE_COMPRESSION_LADDER = [
  { maxWidth: 1200, quality: 0.8 },
  { maxWidth: 800, quality: 0.7 },
  { maxWidth: 600, quality: 0.5 },
  { maxWidth: 400, quality: 0.4 }
] as const
export const CERTIFICATE_MAX_BASE64_BYTES = 2 * 1024 * 1024
export const CERTIFICATE_WIDTH_RANGE = { min: 10, max: 100, step: 1 }

export const RESUME_IMPORT_MAX_BYTES = 10 * 1024 * 1024
export const RESUME_MAX_ITEMS_PER_LIST = 500

export const DEFAULT_SECTION_ICONS: Record<string, string> = {
  basic: 'User',
  skills: 'Zap',
  experience: 'Briefcase',
  projects: 'Rocket',
  education: 'GraduationCap',
  selfEvaluation: 'MessageSquare',
  certificates: 'Trophy'
}

export const LEGACY_SECTION_EMOJI_ICONS: Record<string, string> = {
  '👤': 'User',
  '⚡': 'Zap',
  '💼': 'Briefcase',
  '🚀': 'Rocket',
  '🎓': 'GraduationCap',
  '💬': 'MessageSquare',
  '🏆': 'Trophy',
  '➕': 'Plus'
}

export const DEFAULT_SECTION_TITLES: Record<string, string> = {
  basic: '基本信息',
  skills: '专业技能',
  experience: '工作经历',
  projects: '项目经历',
  education: '教育经历',
  selfEvaluation: '自我评价',
  certificates: '证书荣誉'
}

export const DEFAULT_GLOBAL_SETTINGS: GlobalSettings = {
  themeColor: '#000000',
  fontFamily: DEFAULT_FONT_FAMILY,
  baseFontSize: 14,
  pagePadding: 32,
  paragraphSpacing: 12,
  lineHeight: 1.6,
  sectionSpacing: 16,
  headerSize: 18,
  subheaderSize: 15,
  useIconMode: true,
  centerSubtitle: false,
  flexibleHeaderLayout: false,
  autoOnePage: false,
  pageBreakLinesVisible: true
}

export const DEFAULT_FIELD_ORDER: BasicField[] = [
  { id: '1', key: 'name', label: '', type: 'text', visible: true },
  { id: '2', key: 'title', label: '', type: 'text', visible: true },
  { id: '3', key: 'employementStatus', label: '', type: 'text', visible: true },
  { id: '4', key: 'birthDate', label: '', type: 'date', visible: true },
  { id: '5', key: 'email', label: '', type: 'text', visible: true },
  { id: '6', key: 'phone', label: '', type: 'text', visible: true },
  { id: '7', key: 'location', label: '', type: 'text', visible: true }
]

export const BASIC_FIELD_LABELS: Record<string, string> = {
  name: '姓名',
  title: '职位',
  employementStatus: '状态',
  birthDate: '生日',
  email: '邮箱',
  phone: '电话',
  location: '所在地'
}

/** 可选图标（字段 / 章节通用），值为 Icon 组件里的名字 */
export const ICON_PRESETS: Array<{ name: string; label: string; group: string }> = [
  { name: 'User', label: '用户', group: '个人信息' },
  { name: 'Mail', label: '邮箱', group: '个人信息' },
  { name: 'Phone', label: '电话', group: '个人信息' },
  { name: 'MapPin', label: '位置', group: '个人信息' },
  { name: 'Globe', label: '网站', group: '个人信息' },
  { name: 'AtSign', label: '社交账号', group: '个人信息' },
  { name: 'CalendarRange', label: '时间段', group: '个人信息' },
  { name: 'GraduationCap', label: '学历', group: '教育背景' },
  { name: 'Book', label: '书籍', group: '教育背景' },
  { name: 'Award', label: '证书', group: '教育背景' },
  { name: 'Briefcase', label: '工作', group: '工作经历' },
  { name: 'Building', label: '公司', group: '工作经历' },
  { name: 'Clock', label: '时间', group: '工作经历' },
  { name: 'Code', label: '代码', group: '技能' },
  { name: 'Cpu', label: '硬件', group: '技能' },
  { name: 'Database', label: '数据库', group: '技能' },
  { name: 'Terminal', label: '命令行', group: '技能' },
  { name: 'Layers', label: '分层', group: '技能' },
  { name: 'Zap', label: '效率', group: '技能' },
  { name: 'Languages', label: '语言', group: '语言' },
  { name: 'Rocket', label: '项目启动', group: '项目' },
  { name: 'Target', label: '目标', group: '项目' },
  { name: 'Link', label: '链接', group: '项目' },
  { name: 'Trophy', label: '奖杯', group: '成就荣誉' },
  { name: 'Medal', label: '奖牌', group: '成就荣誉' },
  { name: 'Star', label: '星标', group: '成就荣誉' },
  { name: 'Heart', label: '热爱', group: '兴趣爱好' },
  { name: 'Music', label: '音乐', group: '兴趣爱好' },
  { name: 'Palette', label: '设计', group: '兴趣爱好' },
  { name: 'Camera', label: '摄影', group: '兴趣爱好' },
  { name: 'Plane', label: '旅行', group: '兴趣爱好' },
  { name: 'Coffee', label: '咖啡', group: '兴趣爱好' },
  { name: 'MessageSquare', label: '消息', group: '其他' },
  { name: 'FileText', label: '文档', group: '其他' },
  { name: 'Lightbulb', label: '想法', group: '其他' },
  { name: 'Send', label: '投递', group: '其他' },
  { name: 'Settings', label: '设置', group: '其他' },
  { name: 'Plus', label: '加号', group: '其他' }
]

export const ICON_GROUPS = Array.from(new Set(ICON_PRESETS.map((item) => item.group)))
